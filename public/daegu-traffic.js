import {fleetSpec,styles} from "./daegu-fleet.js";
import {createResidentLife} from "./resident-life.js";
import {taxiSeed} from "./resident-taxi.js";
import {residentStreets} from "./daegu-resident-streets.js";
import {parkingFleet} from "./daegu-parking.js";
import {roads,daeguWalkable} from "./daegu-layout.js";
import {roadHeight} from "./daegu-overpass.js";
import {carFits,drivingHeight,onOverpass} from "./daegu-car-motion.js";
import {obstacleBox} from "./daegu-obstacles.js";
import {rollDuration} from "./daegu-roll.js";
import {lanePlan,laneTurns} from "./daegu-lanes.js";
import {signalAhead} from "./daegu-signals.js";
import {slideQueue} from "./daegu-pileup.js";
import {overlap} from "./daegu-contact.js";
import {cityHours,streetJob,turnLamp} from "./city-hours.js";
import {unjam,freeSpace,reverseSpeed,pass} from "./daegu-avoid.js";

// Distances are metres. Work on directed traffic lanes (never the pedestrian
// navigation graph). Build once, then only visit nearby pieces when spawning.
export {styles};
function stable(id){
  const key=String(id);
  let value=0x811c9dc5;
  for(let i=0;i<key.length;i++)value=Math.imul(value^key.charCodeAt(i),16777619);
  return (value^(value>>>16))>>>0;
}

const cell=96,limit=26,spawn=193,despawn=244,rad=Math.PI/180;
const bin=n=>Math.floor(n/cell),key=(x,z)=>x*4096+z;
const node=p=>Math.round(p.x*10)*200000+Math.round(p.z*10);
const separation=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const sameLevel=(a,b)=>a.h==null||b.h==null||Math.abs(a.h-b.h)<=2.6;
let network;

// Right-hand traffic. The simulation indexes lanes from the kerb inwards
// whereas turn:lanes is ordered from the driver's left to the right.
function turnRank(e,q,dot,outgoing){
  const cross=e.ux*q.uz-e.uz*q.ux;
  if(dot>.83&&e.turn.includes("through"))return 0;
  if(cross>.36&&e.turn.includes("right"))return 0;
  if(cross<-.36&&(e.turn.includes("left")||e.turn.includes("reverse")||e.turn.includes("uturn")))return 0;
  // At a divided junction the left turn may not open until the far
  // carriageway. Stay on its short connector, never take a through
  // boulevard from a turn-only lane. Direct turns have priority.
  if(dot>.8){
    const next=lanePlan(q.road);
    if(e.road===q.road||e.turn===q.turn||next.turn&&next.turn===lanePlan(e.road).turn)return -3;
    if(q.len<38&&next.highway?.endsWith("_link")){
      for(const turn of outgoing.get(node(q.b))??[]){
        const side=e.ux*turn.uz-e.uz*turn.ux;
        if(side>.36&&e.turn.includes("right")||side<-.36&&e.turn.includes("left"))return -3;
      }
    }
  }
  return -Infinity;
}
export function trafficNetwork(){
  if(network)return network;
  const outgoing=new Map(),edges=[],tiles=new Map();
  function add(a,b,road,lane,offset,layer,turn){
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(len<.15)return;
    const k=node(a);
    if(!outgoing.has(k))outgoing.set(k,[]);
    const edge={a,b,road,lane,offset,layer,ux:dx/len,uz:dz/len,len};
    if(turn&&turn!=="none")edge.turn=turn;
    outgoing.get(k).push(edge);edges.push(edge);
  }
  for(const road of roads){
    const plan=lanePlan(road);
    if(!plan||plan.highway==="busway"||plan.laneWidth<2.13)continue;
    for(const dir of [1,-1]){
      const n=dir>0?plan.forward:plan.count-plan.forward;
      const field=dir>0?"turn":"backTurn";
      const signed=plan[field]||plan.junctions?.some(c=>c[field]);
      // Two ambient lanes are sufficient on ordinary boulevards. Keep
      // separately signed inner turns too, e.g. the Dasa left turn.
      const v=road.points;
      for(let lane=0;lane<(signed?n:Math.min(2,n));lane++){
        const offset=plan.width*.5-plan.laneWidth*(lane+.5);
        const token=s=>s?.split("|")[n-1-lane];
        if(lane>=2&&![plan,...plan.junctions??[]].some(c=>/left|right|reverse|uturn/.test(token(c[field]))))continue;
        for(let i=1;i<v.length;i++){
          const b=v[dir>0?i:i-1];
          const turns=signed&&laneTurns(road,b,dir);
          // An explicitly blank row suppresses repeat paint in a median;
          // it does not cancel the movement on the rest of the connector.
          const turn=signed&&token(turns===""?plan[field]:turns);
          add(v[dir>0?i-1:i],b,road,lane,offset,plan.layer,turn);
        }
      }
    }
  }
  // The innermost pocket can cross the first carriageway and turn only
  // at the second one (Seongseo-gongdanseo-ro to Gangchang Bridge).
  // Continue that extra lane across the short median, without populating
  // the whole network with additional passing lanes.
  const baseCount=edges.length;
  for(let i=0;i<baseCount;i++){
    const e=edges[i];
    if(e.lane<2||!e.turn?.includes("left")||!e.road.name)continue;
    const choices=outgoing.get(node(e.b));
    if(!choices)continue;
    const q=choices.find(q=>q.lane===0&&q.road!==e.road&&q.road.name===e.road.name&&
      q.road.points.length===2&&q.len<38&&e.ux*q.ux+e.uz*q.uz>.93&&q.layer===e.layer);
    if(!q||choices.some(p=>p.road===q.road&&p.lane===e.lane))continue;
    const p=lanePlan(q.road),n=q.a===q.road.points[0]?p.forward:p.count-p.forward;
    if(n>e.lane)add(q.a,q.b,q.road,e.lane,q.offset-e.lane*p.laneWidth,q.layer,e.turn);
  }
  // Join connected OSM endpoints. Prefer through traffic only among
  // permitted movements. No U-turn directly onto an opposing lane.
  for(const e of edges){
    const choices=outgoing.get(node(e.b));
    if(!choices)continue;
    let best=-Infinity;
    for(const q of choices){
      const dot=e.ux*q.ux+e.uz*q.uz;
      if(dot>-.93&&dot<.93)e.junction=true;
      if(dot<(e.turn?-.8:-.43)||!e.turn&&q.lane!==e.lane)continue;
      if(q.road!==e.road&&(q.layer!==e.layer||e.road.bridge||q.road.bridge)&&
        Math.abs(roadHeight(e.b.x,e.b.z,null,e.road)-roadHeight(q.a.x,q.a.z,null,q.road))>1)continue;
      const rank=e.turn?turnRank(e,q,dot,outgoing)-.28*Math.abs(q.lane-e.lane):0;
      const score=rank+dot+(e.road===q.road ? .28 : e.road.name&&e.road.name===q.road.name ? .19 : 0)
        -(q.layer===e.layer?0:.08);
      if(score>best){best=score;e.next=q;}
    }
    if(e.next&&(!e.next.prev||e.next.rank<best)){
      e.next.prev=e;e.next.rank=best;
    }
  }
  // A path contains the maximal uninterrupted run of one lane. At a merge,
  // retain the downstream link so a side road joins instead of vanishing.
  let serial=0;
  for(const first of edges){
    if(first.route)continue;
    let start=first;
    while(start.prev&&!start.prev.route&&start.prev!==first)start=start.prev;
    const route={id:++serial,length:0};
    let end=start;
    for(let e=start;e&&!e.route&&(!e.prev||e.prev===end||e===start);e=e.next){
      e.route=route;end=e;
      const part={e,at:route.length};
      route.length+=e.len;
      for(let i=bin(Math.min(e.a.x,e.b.x));i<=bin(Math.max(e.a.x,e.b.x));i++){
        for(let j=bin(Math.min(e.a.z,e.b.z));j<=bin(Math.max(e.a.z,e.b.z));j++){
          const k=key(i,j);if(!tiles.has(k))tiles.set(k,[]);
          tiles.get(k).push(part);
        }
      }
    }
    const major=/^(trunk|motorway|primary)/.test(lanePlan(start.road).highway);
    route.speed=(major?13.6:10.7)+Math.min(1,start.lane)*1.6+(serial*43%11)*.14;
    route.spacing=(major?60:81)+(serial*23%21)+start.lane*17;
    route.phase=(serial*173.14)%route.spacing;
    // Short disconnected service ends are unsuitable for through traffic.
    route.usable=route.length>34&&(!!end.next||route.length>145);
    if(!end.next)route.stop=end.b;
  }
  return network=tiles;
}

// Sample an offset lane using a bounded miter at each corner. For a changed
// road width interpolate the offset instead of hopping to the adjacent lane.
function corner(p,a,b){
  const ox=a.uz*a.offset+b.uz*b.offset,oz=a.ux*a.offset+b.ux*b.offset;
  const den=Math.max(1.37,1+a.ux*b.ux+a.uz*b.uz);
  return {x:p.x-ox/den,z:p.z+oz/den};
}
function centre(e){
  return e.centre??=(function(){
    const a=corner(e.a,e.prev??e,e),b=corner(e.b,e,e.next??e);
    return {x:a.x,z:a.z,dx:b.x-a.x,dz:b.z-a.z};
  })();
}
function sample(e,t,p){
  const a=centre(e),f=Math.min(1,Math.max(0,t/e.len));
  p.x=a.x+a.dx*f;p.z=a.z+a.dz*f;
}
const front={},rear={};
function pose(v){
  const e=v.edge,t=v.at;
  sample(e,t,v);
  // Use the wheelbase, not a single short segment, to determine the tangent.
  if(t<2&&e.prev)sample(e.prev,e.prev.len+t-2,rear);else sample(e,t-2,rear);
  if(t+2>e.len&&e.next)sample(e.next,t+2-e.len,front);else sample(e,t+2,front);
  v.x=(rear.x+2*v.x+front.x)*.25;v.z=(rear.z+2*v.z+front.z)*.25;
  v.h=drivingHeight(v.x,v.z,v.h,e.road);
  const dx=front.x-rear.x,dz=front.z-rear.z,n=Math.hypot(dx,dz);
  v.ux=n>.01?dx/n:e.ux;v.uz=n>.01?dz/n:e.uz;
  v.heading=(360+Math.atan2(v.ux,-v.uz)/rad)%360;
}
function addNearby(active,ids,time,observer,drivers,initial,residents,capacity,hours){
  const candidates=[],seen=new Set(),stalled=new Set();
  // Keep a stationary queue from consuming the entire vehicle budget. A
  // dead-end route entering the visible area would have no safe exit.
  for(const q of active)if(q.wait>2.5||q.waitingForLight&&q.speed<.3)stalled.add(q.edge.route);
  const {x,z}=observer;
  for(let i=bin(x-spawn-18);i<=bin(x+spawn+18);i++){
    for(let j=bin(z-spawn-18);j<=bin(z+spawn+18);j++){
      const parts=network.get(key(i,j));if(!parts)continue;
      for(const {e,at} of parts){
        const r=e.route;
        if(!r.usable||stalled.has(r)||r.stop&&separation(r.stop,observer)<95**2)continue;
        const offset=time*.001*r.speed+r.phase;
        const first=Math.ceil((at-offset)/r.spacing);
        for(let seq=first;seq*r.spacing+offset<at+e.len;seq++){
          const id="traffic-"+(r.id*1000000+((1000000-seq%1000000)%1000000));
          if(ids.has(id)||seen.has(id))continue;
          seen.add(id);
          const v={id,edge:e,at:seq*r.spacing+offset-at,speed:r.speed,braking:false};
          pose(v);
          const distance=separation(v,observer);
          if(distance>spawn**2||(!initial&&distance<90**2))continue;
          if(!onOverpass(v.x,v.z,v.h)&&!daeguWalkable(v))continue;
          v.distance=distance;
          candidates.push(v);
        }
      }
    }
  }
  candidates.sort((a,b)=>a.distance-b.distance);
  for(const v of candidates){
    if(active.length>=capacity)break;
    if(active.some(q=>separation(q,v)<8**2&&sameLevel(q,v))||
       drivers.some(q=>separation(q,v)<10**2&&sameLevel(q,v)))continue;
    const key=stable(v.id),job=hours?streetJob(key,hours):0;
    const cab=!job&&key%(hours?.late?3:6)===0,type=cab?0:(key>>>5)%3;
    const spec=fleetSpec(type,key>>>10,cab,job);
    if(obstacleBox(v.x,v.z,v.heading,spec.width*.5,spec.length*.5,v.h))continue;
    v.car={id:v.id,ambient:true,job,type,cab,paintIndex:key>>>10,spec};
    v.key=key;v.scheduled=!!hours;
    v.roster=residents;
    v.driver=residents.driver(v.id,key,time,observer);
    if(!v.driver)break;
    if(cab){
      if(hours&&(hours.late||hours.dining||key%12===0))v.rider=residents.taxiRider?.(v.id,key,time,observer);
      v.car.paintIndex=taxiSeed(v.car.paintIndex,v.rider,v.rider?.tipsyUntil>time);
    }
    active.push(v);ids.add(v.id);
  }
}
function avoid(v,p,player){
  if(v.pass&&(p===v.pass.other||player&&separation(p,v.pass.other)<.04))return;
  // The lane reference stays put while a struck car slides. Give way to
  // its real position, including when it comes to rest in an adjacent lane.
  const dx=p.x+(p.drift?.x??0)-v.x-(v.drift?.x??0);
  const dz=p.z+(p.drift?.z??0)-v.z-(v.drift?.z??0);
  if(dx*dx+dz*dz>38**2||!sameLevel(p,v))return;
  const ahead=dx*v.ux+dz*v.uz,across=dx*v.uz-dz*v.ux;
  if(ahead<.01)return;
  if(p.pedestrian){
    const spec=v.car.spec;
    // Reserve the crossing until the walker is clear of both front corners.
    if(p.crossing&&Math.abs(across)<spec.width*.5+2.15&&Math.abs(p.h-v.h)<1.6){
      const gap=Math.max(0,ahead-spec.length*.5-1.7);
      v.room=Math.min(v.room,gap);v.target=Math.min(v.target,Math.sqrt(gap*6));
      v.waitingForLight=true;
    }
    if(p.h<v.h+spec.top&&p.h+1.5>v.h&&Math.abs(across)<spec.width*.5+.48){
      const gap=Math.max(0,ahead-spec.length*.5-.68);
      v.room=Math.min(v.room,gap);
      v.target=Math.min(v.target,gap*1.4);
    }
    return;
  }
  const ox=player?Math.sin((p.heading??0)*rad):p.ux,oz=player?-Math.cos((p.heading??0)*rad):p.uz;
  const dot=ox*v.ux+oz*v.uz,det=v.ux*oz-v.uz*ox;
  const speed=p.speed??0;
  if(Math.abs(across)<(player?2.15:1.99)){
    const safe=(player?6.15:5.46)+(v.gap||0),lead=Math.max(0,dot*speed);
    if(!player&&ahead<10&&p.waitingForLight)v.waitingForLight=true;
    v.room=Math.min(v.room,Math.max(0,ahead-safe+.45));
    v.target=Math.min(v.target,Math.max(0,(ahead-safe)*.89+lead*.74));
  }
  // Vehicles approaching a common crossing yield by time-to-intersection.
  // Drivers take priority, and NPC ties use a stable id in both directions.
  if(Math.abs(det)<.24||speed<.65)return;
  const a=(dx*oz-dz*ox)/det,b=across/det;
  if(a<=1||b<0||a>32||b>32)return;
  const wait=a/Math.max(v.speed,.75)-b/speed;
  if(Math.abs(wait)>1.35||(!player&&(wait<-.09||Math.abs(wait)<=.09&&v.id<p.id)))return;
  v.target=Math.min(v.target,Math.max(0,(a-4.9)*.94));
}
// A short errand on a clear local frontage. Keep all route, collision and
// signal state on the same car while its driver walks to the pavement.
function planVisit(v,time,active,drivers){
  const e=v.edge,car=v.car;
  if(!v.roster)return;
  if(v.rolling||v.drift||car.impactUntil>time){
    v.visit=null;car.walk=null;v.tryVisit=time+30000;return;
  }
  if(!v.visit){
    if(time<(v.tryVisit??0)||!v.rider&&v.key%4!==0||v.pass||v.wait>.3||v.signal<52||v.speed<2||v.speed>13||
      e.lane!==0||e.layer||e.turn||e.road.bridge||e.len-v.at<42||v.at<4||Math.abs(v.shift||0)>.05)return;
    v.tryVisit=time+6000;
    // Keep the Dasa slip-road throat and the merge taper clear of errands.
    if(Math.abs(v.x+11401)<37&&Math.abs(v.z-1798)<74)return;
    const plan=lanePlan(e.road);
    if(plan.width>15||/motorway|trunk|primary/.test(plan.highway)||onOverpass(v.x,v.z,v.h))return;
    // Some short stops leave the rear corner in a wide curb lane.
    const incursion=v.scheduled&&plan.width>=9&&v.key%12===4?.84:0;
    const park=plan.laneWidth*.5+1.17-incursion;
    // Check clearance through the approach, the bay, and the return taper.
    for(let m=0;m<=28;m+=2){
      const side=park*Math.min(1,m/12,(28-m)/12);
      const x=v.x+m*v.ux-side*v.uz,z=v.z+m*v.uz+side*v.ux;
      if(!carFits({x,z,heading:v.heading,h:v.h,spec:car.spec})||
        Math.abs(drivingHeight(x,z,v.h)-v.h)>1.4)return;
    }
    const doorAt=14+(v.rider?car.spec.rearZ:0);
    const door={x:v.x+doorAt*v.ux-park*v.uz,z:v.z+doorAt*v.uz+park*v.ux};
    for(let n=1;n<=4;n+=.5){
      const x=door.x-v.uz*n,z=door.z+v.ux*n;
      if(!daeguWalkable({x,z})||obstacleBox(x,z,0,.32,.32,v.h))return;
    }
    if(!freeSpace(v,door.x,door.z,active,drivers))return;
    v.visit={at:v.at+14,park};
  }
  const visit=v.visit,left=visit.at-v.at;
  if(visit.leaving){
    if(left<=-13){v.visit=null;v.tryVisit=time+70000}
    return;
  }
  if(v.wait>2&&!visit.arrival){
    v.visit=null;v.tryVisit=time+30000;return;
  }
  if(left>.06){
    v.target=Math.min(v.target,Math.sqrt(left*7.5));
    v.room=Math.min(v.room,left);return;
  }
  v.target=0;v.room=0;v.wait=0;
  visit.arrival??=time;
  const t=(time-visit.arrival)/1000;
  if(t>.7&&t<9.7){
    const elapsed=Math.min(t-.7,9.7-t),progress=Math.min(1,elapsed/.6);
    const m=Math.min(3.7,1.11+Math.max(0,elapsed-.6)*1.05);
    const offset=v.rider?car.spec.rearZ:0;
    const x=v.x-m*v.uz+offset*v.ux,z=v.z+m*v.ux+offset*v.uz;
    car.walk={x,z,h:drivingHeight(x,z,v.h)+.095,heading:v.heading+90-180*Math.max(0,Math.min(1,(t-5.1)/.8)),
      moving:m<3.7&&progress===1,progress:progress*progress*(3-2*progress)};
  }else car.walk=null;
  if(t>=10.5&&freeSpace(v,v.x+visit.park*v.uz,v.z-visit.park*v.ux,active,drivers)){
    const rear=active.concat(drivers).some(p=>{
      if(p===v||!sameLevel(v,p))return false;
      const dx=p.x-v.x,dz=p.z-v.z,gap=-dx*v.ux-dz*v.uz;
      return gap>=0&&gap<Math.max(7,(p.speed||0)*1.6)&&Math.abs(dx*v.uz-dz*v.ux-visit.park)<2;
    });
    if(!rear)visit.leaving=true;
  }
}
function plan(v,active,drivers,time){
  // A driver's preferred pace and stopping clearance remain stable through turns.
  v.target=v.edge.route.speed*v.tempo;v.room=Infinity;
  v.waitingForLight=v.signal<Infinity;
  if(!v.visit&&(v.wait>1.35||v.pass||v.yieldTo||time<v.yieldUntil))unjam(v,active,drivers,time);
  if(v.waitingForLight){
    // Follow a 3.7 m/s² braking curve, allowing for travel during a
    // substep. Use a hard stop only for a last-second red or new spawn.
    const room=v.signal<.025?0:v.signal;
    v.room=room;
    v.target=Math.min(v.target,Math.max(0,Math.sqrt(7.4*room)-.15));
  }
  const e=v.edge,left=e.len-v.at;
  if(!e.next)v.target=Math.min(v.target,Math.max(0,left-2));
  else if(left<18&&e.ux*e.next.ux+e.uz*e.next.uz<.86)v.target=Math.min(v.target,4.8+.39*left);
  for(const p of drivers)avoid(v,p,true);
  for(const p of active)if(p!==v)avoid(v,p,false);
  if(!v.car.job)planVisit(v,time,active,drivers);
  // Slow traffic on a multi-lane straight can be passed before a dead stop.
  // Reuse the rear gap, footprint and road-direction checks from unjam.
  if(v.scheduled&&!v.pass&&!v.visit&&!v.waitingForLight&&!v.drift&&!v.rolling&&v.speed>1&&
      v.edge.len-v.at>34&&time>(v.tryPass??0)&&v.target<v.speed+.5){
    v.tryPass=time+1050;
    for(const q of active){
      if(q===v||q.waitingForLight||q.speed>2.5||q.h-v.h>2||v.h-q.h>2)continue;
      const x=q.x-v.x,z=q.z-v.z,d=x*v.ux+z*v.uz;
      if(d<7||d>13||Math.abs(x*v.uz-z*v.ux)>1.2)continue;
      const path=pass(v,q,active,drivers,d,time);
      if(path){path.remaining=26;v.pass=path;break;}
    }
  }
  if(v.car.job===2)v.target=Math.min(v.target,5.7);
  if(v.pass)v.target=Math.min(v.target,3.8);
  if(time<v.yieldUntil){v.target=0;v.room=0;v.wait=0;}
  if(v.rolling||v.car.impactUntil>time){v.target=0;v.room=0;}
}
// Some bridge approaches narrow, and a handful of building footprints
// intrude on the outer lane. Ease towards the centre before the obstruction.
const probe={};
function laneBlocked(v,x,z){
  const {width,length}=v.car.spec;
  return obstacleBox(x,z,v.heading,width*.5,length*.5,v.h);
}
function clearLane(v,travel){
  const x=v.x,z=v.z,ux=v.ux,uz=v.uz;
  const side=v.edge.offset<0?-1:1;
  let target=0;
  if(onOverpass(x,z,v.h)){
    // A surface obstruction under the viaduct must not push traffic
    // sideways into an adjacent lane.
    v.clearAt=null;
  }else if(!v.clearAt||separation(v,v.clearAt)>1){
    for(let i=0;i<=4;i++){
      const shift=i*side*.48;
      probe.x=x+uz*shift;probe.z=z-ux*shift;
      if(!daeguWalkable(probe)||laneBlocked(v,probe.x,probe.z))continue;
      probe.x+=ux*3;probe.z+=uz*3;
      if(!daeguWalkable(probe)||laneBlocked(v,probe.x,probe.z))continue;
      target=shift;break;
    }
    const p=v.clearAt??={};
    p.x=x;p.z=z;p.target=target;
  }else target=v.clearAt.target;
  const passing=v.pass&&v.pass.remaining>0;
  if(passing){
    target=v.pass.offset;
    v.pass.remaining-=travel;
  }
  if(v.visit){
    const progress=Math.max(0,Math.min(1,(14-Math.abs(v.visit.at-v.at))/13));
    target=-v.visit.park*progress;
  }
  const prev=v.shift??0,rate=travel*(v.pass ? .68 : .32);
  const offset=v.shift=prev+Math.max(-rate,Math.min(rate,target-prev));
  if(v.pass&&!passing&&offset===target)v.pass=null;
  v.x+=uz*offset;v.z-=ux*offset;
}
function advance(v,dt,active,drivers,time){
  if(time<v.reverseUntil){
    const distance=Math.min(v.at,reverseSpeed*dt),x=v.x-v.ux*distance,z=v.z-v.uz*distance;
    if(!freeSpace(v,x,z,active,drivers,true)){
      v.reverseUntil=0;
    }else{
      v.at-=distance;v.x=x;v.z=z;v.h=drivingHeight(x,z,v.h,v.edge.road);
    }
    v.braking=true;v.speed=0;return;
  }
  const previous=v.speed;
  v.speed=Math.max(0,Math.min(v.room/Math.max(dt,.001),
    previous+Math.max(-8.4*dt,Math.min(3.2*dt,v.target-previous))));
  v.braking=v.speed<.45||v.target+.45<previous||v.speed+.06<previous;
  if(v.speed===0)return;
  const x=v.x,z=v.z,h=v.h,heading=v.heading,travel=v.speed*dt;
  const edge=v.edge,at=v.at,shift=v.shift,passing=v.pass,remaining=passing?.remaining;
  v.at+=travel;
  while(v.at>v.edge.len&&v.edge.next){
    v.at-=v.edge.len;v.edge=v.edge.next;
  }
  pose(v);
  clearLane(v,travel);
  // An input way may be shorter than the car. Bound displacement and yaw
  // through merges, even when the next piece has a different cross section.
  const dx=v.x-x,dz=v.z-z,dist=Math.hypot(dx,dz),cap=travel*1.085;
  if(dist>cap){v.x=x+dx*cap/dist;v.z=z+dz*cap/dist;}
  if((passing||v.visit)&&dist>.001)v.heading=Math.atan2(dx,-dz)/rad;
  const yaw=(v.heading-heading+540)%360-180,turn=dt*(111-2.4*v.speed);
  v.heading=(heading+Math.max(-turn,Math.min(turn,yaw))+360)%360;
  v.h=drivingHeight(v.x,v.z,h,v.edge.road);
  let blocked=!onOverpass(v.x,v.z,v.h)&&!daeguWalkable(v);
  if(!v.drift&&laneBlocked(v,v.x,v.z))blocked=true;
  if(h-v.h>=1&&onOverpass(x,z,h))blocked=true;
  if((passing||v.visit)&&!freeSpace(v,v.x,v.z,active,drivers))blocked=true;
  // The road itself may be clear while a displaced body is still on the
  // shoulder. If it cannot drive ahead, ease back towards the lane first.
  if(v.drift){
    const d=v.drift;
    d.rejoin=!carFits({x:v.x+d.x,z:v.z+d.z,h:v.h,heading:v.heading,spec:v.car.spec});
    if(d.rejoin){
      blocked=true;
      // At a corner the wall can also block the sideways correction.
      // Back off by a short, damped pulse only once the body has stopped.
      // slideQueue still sweeps this motion against walls and other cars.
      if(v.wait>.1&&v.wait<1.25&&d.vx===0&&d.vz===0&&d.x*d.x+d.z*d.z>1.65**2){
        d.vx=-3.1*Math.sin(heading*rad);d.vz=3.1*Math.cos(heading*rad);
      }
    }
  }
  // Check the swept lane's end pose too: the front swings out in turns.
  for(const q of drivers){
    if(q.mounted){
      if(separation(q,v)<25&&sameLevel(q,v)&&separation(q,v)<(q.x-x)**2+(q.z-z)**2&&
        overlap(v,v.car.spec,q,q.spec,.06)){blocked=true;break;}
      continue;
    }
    if(!q.pedestrian||separation(q,v)>16||q.h>=v.h+v.car.spec.top||q.h+1.5<=v.h)continue;
    const dx=q.x-v.x,dz=q.z-v.z,c=Math.cos(v.heading*rad),s=Math.sin(v.heading*rad);
    if(Math.abs(dx*c+dz*s)<v.car.spec.width*.5+.34&&Math.abs(dx*s-dz*c)<v.car.spec.length*.5+.34&&
      separation(q,v)<(q.x-x)**2+(q.z-z)**2){blocked=true;break;}
  }
  for(const q of active){
    if(q===v||!sameLevel(q,v))continue;
    const qx=q.x+(q.drift?.x??0)-(v.drift?.x??0),qz=q.z+(q.drift?.z??0)-(v.drift?.z??0);
    const d=(qx-v.x)**2+(qz-v.z)**2;
    if(d<2.65**2&&d<(qx-x)**2+(qz-z)**2){blocked=true;break;}
  }
  if(blocked){
    v.x=x;v.z=z;v.h=h;v.heading=heading;v.speed=0;v.braking=true;
    v.shift=shift;
    if(passing){passing.remaining=remaining;v.pass=passing;}
    v.edge=edge;v.at=at;
  }else if(v.signal<Infinity)v.signal=Math.max(0,v.signal-Math.hypot(v.x-x,v.z-z));
  v.ux=Math.sin(v.heading*rad);v.uz=-Math.cos(v.heading*rad);
}

// Keep a short displacement beside the lane coordinate, so braking traffic
// can be pushed out of line without teleporting back on its next update.
function finishSlide(v,time,dt){
  const p=v.car,d=v.drift,recovering=!v.rolling&&time>p.impactUntil;
  // Commit travel along the lane to the traffic simulation. The remaining
  // lateral offset can be recovered smoothly after the other driver lets go.
  if(!recovering){
    const along=(p.x-v.x)*v.ux+(p.z-v.z)*v.uz;
    if(Math.abs(along)>.025){
      v.at+=Math.max(-32*dt,Math.min(32*dt,along));
      while(v.at>v.edge.len&&v.edge.next){v.at-=v.edge.len;v.edge=v.edge.next;}
      while(v.at<0&&v.edge.prev){v.edge=v.edge.prev;v.at+=v.edge.len;}
      v.at=Math.max(0,Math.min(v.edge.len,v.at));
      pose(v);
      // The lane reference may round a bend during a sideswipe. Keep
      // the yaw of the body that actually cleared the wall in slideQueue.
      // Steering can resume once the impact has settled.
      v.heading=p.heading;
    }
  }
  d.x=p.x-v.x;d.z=p.z-v.z;
  p.h=drivingHeight(p.x,p.z,v.h,v.edge.road);
  if(recovering&&v.wait>.9&&v.speed<.3&&Math.hypot(d.x,d.z)<1.65&&Math.hypot(d.vx,d.vz)<.04){
    // At rest the lane correction has no forward travel to work with.
    // Hand the offset back to the steering planner at the actual position
    // so a compressed queue can yield or back out after a collision.
    v.shift=(v.shift??0)+d.x*v.uz-d.z*v.ux;
    v.x=p.x;v.z=p.z;v.h=p.h;v.clearAt=null;
    delete v.drift;
  }else if(Math.hypot(d.x,d.z,d.vx,d.vz)<.012)delete v.drift;
}

// Caller retains control of vehicle impact feedback. The per-car public
// objects and result array stay allocated while in range. Simulation state
// and the road graph never enter the network snapshot.
// Fixed-density simulations can still be used for repeatable collision replays.
export function createTraffic({scheduled=false}={}){
  trafficNetwork();
  const active=[],ids=new Set(),visible=[],parking=parkingFleet(),reserved=new Set();
  let last=-Infinity,next=0,px=0,pz=0,roster;
  function suspend(){
    if(!roster&&!active.length)return;
    active.length=0;ids.clear();roster?.finishTrips(ids);roster=null;last=-Infinity;
  }
  // A standalone simulation uses real residents too, with lane speed as
  // its fixed baseline. Live worlds also enable individual pace and errands.
  let standalone;
  function tick(time,observer,dt,drivers=[],residents){
    residents??=standalone??=createResidentLife(residentStreets,"daegu","daegu");
    const reset=roster!==residents||time<last||time-last>3200||(observer.x-px)**2+(observer.z-pz)**2>120**2;
    if(reset){
      active.length=0;ids.clear();next=time;
      roster?.finishTrips(ids);roster=residents;
    }
    const seconds=reset?0:Math.max(0,Math.min(.35,dt??(time-last)*.001));
    last=time;px=observer.x;pz=observer.z;
    for(let i=active.length-1;i>=0;i--){
      const v=active[i],distance=separation(v,observer);
      const p=v.car;
      // Keep rollAt through recovery for the shared re-impact cooldown.
      v.rolling=p.rollAt!=null&&time<p.rollAt+rollDuration;
      if(v.rolling){v.wait=0;continue;}
      v.wait=v.speed<.3&&!v.waitingForLight&&!(p.impactUntil>time)?(v.wait??0)+seconds:0;
      if(distance>despawn**2||distance>95**2&&!v.waitingForLight&&(v.wait>7||!v.edge.next&&v.edge.len-v.at<3)){
        ids.delete(v.id);active.splice(i,1);
      }
    }
    const lots=parking(time,observer,seconds,drivers,residents,reserved,reset);
    const capacity=limit-lots.length;
    // On entering a new parking catchment release distant traffic first.
    while(active.length>capacity){
      let far=-1,range=95**2;
      for(let i=0;i<active.length;i++){
        const d=separation(active[i],observer);
        if(d>range&&!active[i].rolling){far=i;range=d;}
      }
      if(far<0)break;
      ids.delete(active[far].id);active.splice(far,1);
    }
    if(time>=next){
      // Seed a full approach on arrival. Change the arrival rate, never
      // remove a visible driver because rush hour has ended.
      const hours=scheduled?cityHours(time):null;
      const arrivals=hours?Math.max(0,hours.fleet-lots.length):capacity;
      if(active.length<arrivals)addNearby(active,ids,time,observer,drivers,reset,residents,arrivals,hours);
      next=time+420;
    }
    for(const id of ids)reserved.add(id);
    residents?.finishTrips(reserved);reserved.clear();
    const obstacles=lots.length?drivers.concat(lots.map(v=>v.car)):drivers;
    for(const v of active){
      if(!v.tempo){
        const seed=v.driver.seed??v.key;
        const live=residents!==standalone;
        v.tempo=live ? .92+(seed%9)*.01:1;v.gap=live?((seed>>>5)%7)*.085:0;
        if(!live)v.roster=null;
        v.car.motorist={id:v.driver.id,serial:v.driver.serial,look:v.driver.look,character:v.driver.character,coat:v.driver.coat};
      }
      if(seconds>0)v.signal=signalAhead(v,time);
    }
    for(let left=seconds;left>1e-6;left-=.08){
      for(const v of active)plan(v,active,obstacles,time);
      for(const v of active)advance(v,Math.min(left,.08),active,obstacles,time);
    }
    visible.length=0;
    let sliding=false;
    for(const v of active){
      const p=v.car;
      p.x=v.x+(v.drift?.x??0);p.z=v.z+(v.drift?.z??0);p.h=v.drift?drivingHeight(p.x,p.z,v.h,v.edge.road):v.h;
      const angle=((v.heading-(p.heading??v.heading)+540)%360)-180;
      const turn=Math.atan2(angle*rad*p.spec.axle,Math.max(.3,seconds*v.speed));
      p.turn=(p.turn||0)+(Math.max(-.58,Math.min(.58,turn))-(p.turn||0))*(1-Math.exp(-10*seconds));
      p.indicator=turnLamp(v,time);
      p.beep=!v.waitingForLight&&!v.visit&&!v.rolling&&v.wait>1.2&&v.wait<1.58&&v.key%3===1;
      p.heading=v.heading;p.braking=v.braking;p.speed=v.speed;
      if(v.rider?.tipsyUntil&&time>=v.rider.tipsyUntil){
        p.paintIndex=taxiSeed(p.paintIndex,v.rider);delete v.rider.tipsyUntil;
      }
      p.motorist.action=p.walk&&!v.rider?"walk":v.visit?.arrival&&!v.visit.leaving?"park":v.rolling||p.impactUntil>time?"impact":v.waitingForLight&&v.speed<.3?"signal":v.braking?"brake":"drive";
      const speed=time<v.reverseUntil?-reverseSpeed:v.speed;
      p.vx=speed*v.ux;p.vz=speed*v.uz;
      if(v.drift||p.kickX!=null)sliding=true;
      visible.push(p);
    }
    for(const v of lots){
      visible.push(v.car);
      if(v.drift||v.car.kickX!=null)sliding=true;
    }
    if(sliding){
      slideQueue(lots.length?active.concat(lots):active,drivers,time,seconds);
      for(const v of lots)if(v.drift){
        const d=v.drift;
        d.x=v.car.x-v.x;d.z=v.car.z-v.z;
        if(Math.hypot(d.x,d.z,d.vx,d.vz)<.012)delete v.drift;
      }
      for(const v of active)if(v.drift)finishSlide(v,time,seconds);
    }
    return visible;
  }
  tick.suspend=suspend;
  return tick;
}
