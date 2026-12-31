import {safeStep} from "./daegu-footpaths.js";
import {daeguWalkable} from "./daegu-layout.js";

const rad=Math.PI/180,spacing=.79;
const sq=(x,y)=>x*x+y*y;
const fixed=p=>p.seat!=null||p.vendor||p.bus||p.daeguRide||p.tumble||p.evading||p.crossing;
const cell=(x,y)=>Math.floor(x/2)*65536+Math.floor(y/2);
const offsets=[-65537,-65536,-65535,-1,0,1,65535,65536,65537];

// Pose corrections never change a shared itinerary or a crossing's signal time.
// Each walker remembers its own detour and rejoins the route gradually.
export function createFootTraffic(){
 const tracks=new Map(),held=new Set(),cells=new Map(),actors=[],pairs=[];
 let last=-Infinity;
 function resolve(locals,players,clock){
   const dt=Math.max(0,Math.min(.1,(clock-last)*.001));
   if(clock<last||clock-last>600)tracks.clear();
   last=clock;cells.clear();held.clear();actors.length=pairs.length=0;
   function add(p,player){
     if(p.bus||p.daeguRide||p.tumble||p.evading)return;
     const movable=!player&&!fixed(p);
     let a=movable&&tracks.get(p.id);
     const fresh=!a||sq(a.tx-p.x,a.ty-p.y)>2.6**2;
     if(fresh)a={x:p.x,y:p.y};
     a.tx=p.x;a.ty=p.y;a.p=p;a.mobile=movable;a.fresh=fresh;
     a.weight=!movable?0:p.stepping?1:.45;
     a.vx=p.stepping?Math.sin(p.heading*rad):0;
     a.vy=p.stepping?-Math.cos(p.heading*rad):0;
     if(movable){
       tracks.set(p.id,a);
       const step=(p.running?4.7:p.stepping?2.45:1.45)*dt;
       const dx=p.x-a.x,dy=p.y-a.y,d=Math.hypot(dx,dy);
       a.ox=a.x;a.oy=a.y;
       if(d>step){
         a.x+=dx*step/d;a.y+=dy*step/d;
       }else{a.x=p.x;a.y=p.y;}
       // A signal crossing, portal or lift can change route in one tick.
       if(d>1.8&&!safeStep(p,a.x-50000,a.y-40000)){a.x=p.x;a.y=p.y;a.fresh=true;}
     }
     actors.push(a);
     const key=cell(a.x,a.y);
     for(const offset of offsets){
       const group=cells.get(key+offset);
       if(!group)continue;
       for(const b of group)if((a.mobile||b.mobile)&&sq(a.x-b.x,a.y-b.y)<3.24){
         pairs.push(a,b);
       }
     }
     if(!cells.has(key))cells.set(key,[]);
     cells.get(key).push(a);
   }
   for(const p of players)add(p,true);
   // Resolve contacts in ID order, independent of distance ranking or packets.
   const walkers=locals.slice().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
   for(const p of walkers){held.add(p.id);add(p,false);}
   for(const id of tracks.keys())if(!held.has(id))tracks.delete(id);
   function shift(a,dx,dy){
     if(!a.mobile)return false;
     let x=a.x+dx,y=a.y+dy;
     if(!a.fresh){
       const d=Math.hypot(x-a.ox,y-a.oy),cap=(a.p.running?5.5:3.45)*dt;
       if(d>cap){x=a.ox+(x-a.ox)*cap/d;y=a.oy+(y-a.oy)*cap/d;}
     }
     if(sq(x-a.tx,y-a.ty)>1.8**2)return false;
     if(!safeStep(a.p,x-50000,y-40000)||!daeguWalkable({x:x-50000,z:y-40000}))return false;
     a.x=x;a.y=y;return true;
   }
   for(let iteration=0;iteration<4;iteration++){
     let changed=false;
     for(let i=0;i<pairs.length;i+=2){
       const a=pairs[i],b=pairs[i+1],dx=a.x-b.x,dy=a.y-b.y;
       const d=Math.hypot(dx,dy),w=a.weight/(a.weight+b.weight);
       // Approach head-on: walk on the right before the shoulders touch.
       if(!iteration&&d>.15&&d<1.68){
         const closing=((b.vx-a.vx)*dx+(b.vy-a.vy)*dy)/d;
         const lateral=Math.abs((b.vx-a.vx)*dy-(b.vy-a.vy)*dx);
         if(closing>.48&&lateral<1.2){
           const step=Math.min(.92*dt,(1.68-d)*.12);
           shift(a,-a.vy*step,a.vx*step);shift(b,-b.vy*step,b.vx*step);
           changed=true;
         }
       }
       if(d>=spacing)continue;
       const push=spacing-d;
       const u=d>.0001?dx/d:a.p.id<b.p.id?1:-1,v=d>.0001?dy/d:0;
       const moved=shift(a,u*push*w,v*push*w);
       const rest=moved?1-w:1;
       if(!shift(b,-u*push*rest,-v*push*rest)&&moved&&rest)shift(a,u*push*rest,v*push*rest);
       changed=true;
     }
     if(!changed)break;
   }
   // Along a wall, pushing directly apart may fail for both actors. Try
   // the two tangents, preferring a new arrival over an established walker.
   for(let i=0;i<pairs.length;i+=2){
     const a=pairs[i],b=pairs[i+1];
     if(sq(a.x-b.x,a.y-b.y)>=.67**2)continue;
     const first=a.fresh||!b.mobile?a:b;
     for(const q of [first,first===a?b:a]){
       if(!q.mobile)continue;
       const other=q===a?b:a;
       const angle=Math.atan2(q.y-other.y,q.x-other.x);
       let placed=false;
       for(const turn of [0,1,-1,2,-2,3,-3,4]){
         const r=angle+turn*Math.PI/4;
         const x=other.x+Math.cos(r)*spacing,y=other.y+Math.sin(r)*spacing;
         if(actors.some(o=>o!==q&&o!==other&&sq(o.x-x,o.y-y)<.69**2))continue;
         if(!q.fresh&&sq(x-q.x,y-q.y)>.48**2)continue;
         if(sq(x-q.tx,y-q.ty)>2.4**2||!safeStep(q.p,x-50000,y-40000)||
            !daeguWalkable({x:x-50000,z:y-40000}))continue;
         q.x=x;q.y=y;placed=true;break;
       }
       if(placed)break;
     }
   }
   for(const a of actors)if(a.mobile){
     const p=a.p;
     if((a.x!==p.x||a.y!==p.y)&&safeStep(p,a.x-50000,a.y-40000)&&daeguWalkable({x:a.x-50000,z:a.y-40000})){
       p.x=a.x;p.y=a.y;
       if(!a.fresh&&dt>0&&sq(a.x-a.ox,a.y-a.oy)<(.085*dt)**2)p.stepping=false;
     }else{a.x=p.x;a.y=p.y;}
   }
 }
 return {resolve,held};
}
