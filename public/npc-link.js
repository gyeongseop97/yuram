import {npcCode,npcId,npcSerial} from "./npc-wire.js";
import {residentAppearance} from "./resident-appearance.js";

export function npcProfile(code){
 const id=npcId(code);
 return id.startsWith("motorist-")?{id,parkingDriver:true}:{id,...residentAppearance(npcSerial(code))};
}

// Itineraries already use room time. Exchange only the nearest poses to
// reconcile different render budgets, parking avoidance and camera origins.
export function createNpcLink(){
 let generation=0,impactStamp,owner,active=false,leader=false,latest,remote,lastCapture=-Infinity;
 const byId=new Map(),pending=new Map(),seen=new Map(),inbox=new Map(),prior=new Map();
 function reset(id){
   generation++;impactStamp=undefined;owner=id;active=leader=false;latest=remote=null;lastCapture=-Infinity;
   byId.clear();pending.clear();seen.clear();inbox.clear();prior.clear();
 }
 function nearby(peers,me,clock){
   active=false;leader=true;
   for(const [id,p] of peers){
     const d=(p.position.x-me.x)**2+(p.position.y-me.y)**2;
     if(d<75**2)active=true;
     if(d<30**2&&id<owner&&!p.avatar?.daeguRide?.driver&&p.live?.frames?.length&&
       p.live.frames.at(-1).at>clock-850)leader=false;
   }
   if(!active||!leader){latest=null;prior.clear();lastCapture=-Infinity;}
   if(!active){remote=null;impactStamp=undefined;}
 }
 function share(row){
   if(pending.size<48)pending.set(row[0],row);
 }
 function packet(clock){
   for(const [id,r] of pending)if(clock-r[1]>1200)pending.delete(id);
   return pending.size?[...pending.values()].slice(0,16):undefined;
 }
 function receive({impacts=[],crowd,impactStamp:stamp},clock){
   if(stamp!=null)impactStamp=stamp;
   for(const [code,t] of seen)if(clock-t>6700)seen.delete(code);
   for(const r of impacts){
     const [code,t]=r;
     if(clock-t>6250)continue;
     if(pending.get(code)?.[1]<=t+6200)pending.delete(code);
     if(seen.get(code)>=t)continue;
     seen.set(code,t);inbox.set(code,r);
   }
   if(crowd&&crowd.id<owner&&clock-crowd.at<950&&(!remote||crowd.at>remote.at)){
     remote={...crowd,actors:crowd.rows.map(r=>({profile:npcProfile(r[0]),r}))};
   }
 }
 function capture(locals,clock,me){
   if(!leader||clock-lastCapture<340)return;
   const dt=(clock-lastCapture)*.001;
   lastCapture=clock;
   const d=p=>(p.x-me.x)**2+(p.y-me.y)**2;
   const list=locals.filter(p=>!p.evading&&!p.crossing&&!p.daeguRide&&!p.bus&&p.seat==null&&
     d(p)<38**2&&Number.isFinite(p.heading)&&npcCode(p.id)!=null).sort((a,b)=>d(a)-d(b)).slice(0,32);
   const rows=list.map(p=>{
     const old=prior.get(p.id);
     let vx=0,vy=0;
     if(old&&dt<1&&p.stepping){
       vx=Math.round((p.x-old.x)*10/dt);vy=Math.round((p.y-old.y)*10/dt);
       if(Math.hypot(vx,vy)>80)vx=vy=0;
     }
     return [npcCode(p.id),Math.round((p.x-50000)*100),Math.round((p.y-40000)*100),
       Math.round(p.heading%360),+!!p.stepping+2*!!p.running,vx,vy];
   });
   prior.clear();for(const p of list)prior.set(p.id,{x:p.x,y:p.y});
   latest=[Math.round(clock),rows];
 }
 function sync(locals,clock,me){
   if(!active)return;
   capture(locals,clock,me);
   if(!remote||clock-remote.at>950)return;
   const lead=Math.min(.64,Math.max(0,(clock-remote.at)*.001));
   byId.clear();for(const p of locals)byId.set(p.id,p);
   for(const {r,profile} of remote.actors){
     const [,a,b,heading,flags,vx,vy]=r,x=50000+a/100+lead*vx/10,y=40000+b/100+lead*vy/10;
     if((me.x-x)**2+(me.y-y)**2>42**2)continue;
     let p=byId.get(profile.id);
     if(p?.daeguRide||p?.bus||p?.seat!=null)continue;
     if(!p){p={...profile};locals.push(p);}
     // Keep the exact continuous local path when prediction already agrees.
     else if((p.x-x)**2+(p.y-y)**2<.12**2&&!!p.stepping===!!(flags&1)&&Math.abs(p.heading-heading)<3)continue;
     Object.assign(p,{x,y,heading,stepping:!!(flags&1),running:!!(flags&2)});
   }
 }
 return {reset,nearby,sync,share,packet,receive,get generation(){return generation;},
   crowd:clock=>latest&&clock-latest[0]<550?latest:undefined,
   cursor:()=>remote?.at,get impactStamp(){return impactStamp;},drain(fn){for(const r of inbox.values())fn(r);inbox.clear();}};
}
export const npcLink=createNpcLink();
