import {fleetSpec} from "./daegu-fleet.js";
import {residentAppearance} from "./resident-appearance.js";
import {localDaegu} from "./region-coordinates.js";
import {rollDuration,startRoll} from "./daegu-roll.js";

// Each patch of road has one publisher: first live session ID covering it.
// Send only cars in that patch, using the existing authenticated motion stream.
// Units: centimetres in Daegu space, tenths of degrees, server milliseconds.
const radius=160,expiry=1450,round=Math.round;
const actions=["drive","brake","signal","impact","park","walk","reverse"];
const distance=(p,q)=>(p.x-q.x)**2+(p.z-q.z)**2;
const number=p=>Number(p.id.slice(8));
function pack(p,at){
  const flags=p.type+(p.cab?4:0)+(p.braking?8:0)+Math.max(0,actions.indexOf(p.motorist.action))*16+(p.indicator||0)*128+(p.job||0)*512+(p.beep?2048:0);
  const side=at-p.rollAt<rollDuration?p.rollSide:0;
  const row=[number(p),round(p.x*100),round(p.z*100),round(p.h*100),round(p.heading*10),
    round(p.vx*100),round(p.vz*100),round(p.turn*100)||0,flags,p.paintIndex,p.motorist.serial,
    side?(1+Math.max(0,round(at-p.rollAt)))*side:0,Math.max(0,round((p.impactUntil||0)-at))];
  const w=p.walk;
  if(w)row.push(round((w.x-p.x)*100),round((w.z-p.z)*100),round((w.h-p.h)*100),
    round(w.heading*10),round(w.progress*100),+w.moving);
  return row;
}
function decode(r,at){
  const flags=r[8],side=Math.sign(r[11]);
  return {id:"traffic-"+r[0],x:r[1]/100,z:r[2]/100,h:r[3]/100,heading:r[4]/10,
    vx:r[5]/100,vz:r[6]/100,turn:r[7]/100,type:flags&3,cab:!!(flags&4),braking:!!(flags&8),
    indicator:(flags>>7)&3,job:(flags>>9)&3,beep:!!(flags&2048),action:actions[(flags>>4)&7],paintIndex:r[9],serial:r[10],parking:r[0]<=10,
    rollAt:side?at-Math.abs(r[11])+1:undefined,rollSide:side,impactUntil:at+r[12],
    walk:r.length===19?{x:(r[1]+r[13])/100,z:(r[2]+r[14])/100,h:(r[3]+r[15])/100,
      heading:r[16]/10,progress:r[17]/100,moving:!!r[18]}:null};
}

export function createTrafficLink(){
  const sources=new Map(),local=new Map(),events=new Map(),seen=new Map(),pending=new Map();
  let self="",stamp=-Infinity,views=[],position,passenger=false;
  function reset(id){
    self=id;stamp=-Infinity;position=null;views=[];
    sources.clear();events.clear();pending.clear();seen.clear();local.clear();
  }
  function receive(frame){
    const {id,seq,at,traffic}=frame,old=sources.get(id);
    if(!traffic||id===self||old&&seq<=old.seq)return;
    const cars=new Map();
    for(const row of traffic.cars){
      if(row[10]<0)continue;
      const goal=decode(row,at),last=old?.cars.get(goal.id);
      const body=last&&distance(last.goal,goal)<25**2?last.body:{ambient:true,source:id,...goal};
      cars.set(goal.id,{goal,body});
    }
    sources.set(id,{id,seq,at,cars,...localDaegu(frame)});
    for(const [n,when,vx,vz,side,held] of traffic.hits){
      const token=id+"/"+n;
      if((seen.get(token)??-Infinity)>=when)continue;
      seen.set(token,when);
      const car=local.get("traffic-"+n);
      if(!car||at-when>1150||distance(car,localDaegu(frame))>42**2)continue;
      // Keep a hard hit if a lighter continued push arrives in the same batch.
      if(held&&car.kickX!=null)continue;
      car.kickX=vx/100;car.kickZ=vz/100;
      if(held)car.pressUntil=at+180;
      if(side)startRoll(car,when,side);
      car.impactUntil=Math.max(car.impactUntil||0,at+850,(car.rollAt??-Infinity)+rollDuration);
    }
  }
  function collect(now){
    for(const [key,t] of seen)if(now-t>3000)seen.delete(key);
    for(const [id,v] of sources)if(now-v.at>expiry||now<v.at-2000)sources.delete(id);
    for(const [n,hit] of events)if(now-hit[1]>960)events.delete(n);
  }
  function packet(now,me){
    collect(now);
    const here=localDaegu(me),cars=[];
    if(!passenger&&now-stamp<650&&position&&distance(here,position)<40**2){
      for(const p of local.values())if(distance(p,here)<=radius**2&&cars.length<36)cars.push(pack(p,stamp));
    }
    return {cars,hits:me.daeguRide?.kind==="car"?[...events.values()].slice(-8):[]};
  }
  function impact(car,time,held,side){
    if(!car.source)return;
    const n=number(car),last=events.get(n);
    if(held&&last&&time-last[1]<240)return;
    const hit=[n,round(time),round(car.kickX*100),round(car.kickZ*100),side||0,+held];
    events.set(n,hit);pending.set(n,hit);
  }
  function combine(cars,now,me,dt,styles,residents){
    collect(now);
    position=localDaegu(me);passenger=!!me.daeguRide?.driver;stamp=now;local.clear();
    // A car can cross coverage boundaries. Resolve duplicate IDs before
    // feeding the same result to both the renderer and contact manifold.
    for(const [n,hit] of pending)if(now-hit[1]>520)pending.delete(n);
    views=[...sources.values()].filter(v=>distance(v,position)<325**2).sort((a,b)=>a.id<b.id?-1:1);
    const ours={...position,id:self};
    const first=p=>{
      for(const v of views)if(v.cars.size&&(passenger||v.id<self)&&distance(v,p)<radius**2)return v;
      return ours;
    };
    for(const p of cars)if(first(p)===ours)local.set(p.id,p);
    if(!views.length){pending.clear();return cars;}
    const output=new Map(local);
    for(const v of views)for(const {goal:g,body:p} of v.cars.values()){
      if(distance(g,position)>155**2||first(g)!==v)continue;
      const age=Math.max(0,Math.min(.26,(now-v.at)/1000));
      const oldX=p.x,oldZ=p.z,yaw=p.heading,w=p.walk;
      Object.assign(p,g);
      p.spec=fleetSpec(p.type,p.paintIndex,p.cab,p.job);p.speed=Math.hypot(p.vx,p.vz);
      const alpha=1-Math.exp(-Math.max(.005,dt)*22);
      p.x=oldX+(g.x+g.vx*age-oldX)*alpha;
      p.z=oldZ+(g.z+g.vz*age-oldZ)*alpha;
      p.heading=yaw+((g.heading-yaw+540)%360-180)*alpha;
      if(g.walk&&w&&w!==g.walk){
        p.walk={...g.walk,x:w.x+(g.walk.x-w.x)*alpha,z:w.z+(g.walk.z-w.z)*alpha,
          progress:w.progress+(g.walk.progress-w.progress)*alpha};
      }
      const person=residents?.motorist?.(g.serial);
      if(residents&&(!person||person.visitor))continue;
      if(!p.motorist||p.motorist.serial!==g.serial){
        p.motorist=person?{id:person.id,serial:g.serial,look:person.look,coat:person.coat,character:person.character}:
          {id:"resident-daegu-"+g.serial,serial:g.serial,...residentAppearance(g.serial)};
      }
      p.motorist.action=g.action;
      const n=number(p),hit=pending.get(n);
      if(hit){
        if(now-hit[1]>520||v.at>=hit[1]&&g.impactUntil>v.at)pending.delete(n);
        else{
          const d=Math.max(0,now-hit[1])*.001;
          p.x=oldX+hit[2]*.01*dt*Math.exp(-3.3*d);p.z=oldZ+hit[3]*.01*dt*Math.exp(-3.3*d);
          if(hit[4])startRoll(p,hit[1],hit[4]);
        }
      }
      output.set(p.id,p);
    }
    return [...output.values()];
  }
  // If one publisher covers the full 140 m draw radius there is no need
  // to simulate a second, hidden copy of every lane behind their snapshot.
  function covered(now,me){
    if(!sources.size)return false;
    const here=localDaegu(me);
    for(const v of sources.values())if((v.id<self||me.daeguRide?.driver)&&
        now-v.at<expiry&&now>=v.at-2000&&v.cars.size&&distance(here,v)<18**2)return true;
    return false;
  }
  return {reset,receive,combine,packet,impact,covered};
}
export const trafficLink=createTrafficLink();
