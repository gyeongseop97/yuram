import {visitorLots} from "./daegu-city-parks.js";
import {fleetSpec} from "./daegu-fleet.js";
import {overlap} from "./daegu-contact.js";
import {drivingHeight} from "./daegu-car-motion.js";
import {rollDuration} from "./daegu-roll.js";
import {riverCafe} from "./daegu-river-cafe.js";

export const arcBay=(row,i)=>({x:-11533.7-i*2.67,z:3179.7-row*16.87-i*.2});
const rad=Math.PI/180;
const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const blend=(a,b,s)=>[a[0]+(b[0]-a[0])*s,a[1]+(b[1]-a[1])*s];
// Round each corner once, then drive the sampled route by arc length.
function lane(points,speed,reverse=false){
  const samples=[points[0]];
  for(let i=1;i+1<points.length;i++){
    const a=points[i-1],b=points[i],c=points[i+1];
    const r=Math.min(speed>4?11:4.5,len(a,b)*.49,len(b,c)*.49);
    const p=blend(b,a,r/len(a,b)),q=blend(b,c,r/len(b,c));
    for(let j=0;j<=36;j++){
      const t=j/36;
      samples.push(blend(blend(p,b,t),blend(b,q,t),t));
    }
  }
  samples.push(points.at(-1));
  const ends=[0];
  for(let i=1;i<samples.length;i++)ends.push(ends.at(-1)+len(samples[i-1],samples[i]));
  const distance=ends.at(-1),duration=distance/speed;
  return {duration,at(t){
    const u=Math.min(1,t/duration),d=distance*u*u*(3-2*u);
    let i=1;
    while(i<ends.length-1&&ends[i]<d)i++;
    const a=samples[i-1],b=samples[i],m=ends[i]-ends[i-1];
    const [x,z]=blend(a,b,(d-ends[i-1])/m);
    return {x,z,heading:(Math.atan2(b[0]-a[0],a[1]-b[1])/rad+(reverse?540:360))%360,
      speed:speed*6*u*(1-u)*(reverse?-1:1)};
  }};
}
function trip(index,row,bay){
  let approach,leave,loop;
  if(row>=0){
    const {x,z}=arcBay(row,bay),south=row===0,street=south?3170.5:3152.9;
    const aisle=street+(x+(south?11528.1:11525.3))*(south?.041:.063);
    // Join the westbound aisle downstream of the corner. A long vehicle
    // can now complete its turn before sharing the same diagonal exit.
    const west=south?[-11565.1,3169.15]:[-11588.3,3148.9];
    const east=south?[-11528.1,3170.5]:[-11525.3,3152.9];
    approach=[[x+4,aisle+.21],[x,aisle],[x,z]];
    // Back into the aisle facing west. Continue round the actual perimeter.
    leave=approach.slice().reverse();
    loop=[leave.at(-1),west,...(south?[]:[[-11569.4,3168.8]]),[-11541.8,3196],[-11532.8,3185.8],
      [-11531.3,3183.6],...(south?[]:[[-11528.1,3170.5]]),east,approach[0]];
  }else{
    const x=riverCafe.x+21,z=riverCafe.z-11.36+bay*2.77;
    const slot=[x+(bay%2?5.41:-5.41),z];
    approach=[[x,z-4],[x,z],slot];
    leave=[slot,[x,z],[x,z+4]];
    // The café court has one mouth. Turn in the head of the driveway.
    loop=[leave.at(-1),[x,2919.4],[x+3.3,2915],[x+.4,2912.35],[x-3.5,2914.4],[x-2.1,2918.8],approach[0]];
  }
  const enter=lane(approach,1.56),exit=lane(leave,1.32,true),run=lane(loop,row<0?2.8:5.2);
  const period=row<0?74:row===0?83:96,stay=period-enter.duration-exit.duration-1-run.duration;
  return {index,row,bay,period,at(t){
    if(t<enter.duration)return enter.at(t);
    t-=enter.duration;
    if(t<stay)return {...enter.at(enter.duration),park:t,stay};
    t-=stay;
    if(t<exit.duration+1)return exit.at(Math.min(t,exit.duration));
    return run.at(t-exit.duration-1);
  }};
}

// Compact courts share the entrance for arrival and departure. Back out
// along the same arc and stop before selecting forward gear again.
function cityVisit(index,centre,bay){
  const points=[[0,.8],[0,bay.v],[6.33*bay.side,bay.v]].map(([u,v])=>{
    const {x,z}=centre.at(u,v);return [x,z];
  });
  const enter=lane(points,Math.max(1.5,(bay.v+6.33)/10)),leave=lane(points.reverse(),1.8,true);
  const period=61+index%5*7,stay=period-enter.duration-leave.duration-1.5;
  return {index,centre,row:3,bay,period,at(t){
    if(t<enter.duration)return enter.at(t);
    t-=enter.duration;
    if(t<stay)return {...enter.at(enter.duration),park:t,stay};
    return leave.at(Math.min(leave.duration,t-stay));
  }};
}
function walkOutside(p,t,stay,court){
  const age=Math.min(t,stay-t);
  if(age<.7)return null;
  const a=p.heading*rad,s=Math.sin(a),c=Math.cos(a),progress=Math.min(1,(age-.7)/.65);
  const d=Math.min(3.8,Math.max(0,age-1.35)*1.12);
  const travel=court?-d:d,x=p.x-1.33*c+travel*s,z=p.z-1.33*s-travel*c;
  return {x,z,h:drivingHeight(x,z,p.h),progress:progress*progress*(3-2*progress),
    heading:p.heading+(court?180:0)+180*Math.max(0,Math.min(1,t-stay*.5+.5)),moving:d>0&&d<3.8};
}
export function parkingFleet(){
  const visits=[[0,2],[0,5],[1,3],[1,6],[1,9],[2,2],[2,6],[2,10],[-1,1],[-1,3]];
  // Alternate stalls are unassigned so a player's parked rental always wins.
  const alternatives=[1,6,2,7,10,1,7,11,0,2];
  const plans=visits.map(([row,bay],i)=>[trip(i,row,bay),trip(i,row,alternatives[i])]);
  for(const lot of visitorLots){
    const choices=lot.bays.filter(b=>b.v>=4.7&&b.v<=lot.end-3).slice(-2);
    if(choices.length===2)plans.push(choices.map(b=>cityVisit(plans.length,lot,b)));
  }
  const fleet=new Map(),live=[],arcCentre=arcBay(1,6);
  return (time,eye,dt,occupied,residents,ids,reset)=>{
    live.length=0;
    if(reset)fleet.clear();
    for(const options of plans){
      const {index:i,row,period}=options[0],centre=options[0].centre??(row<0?riverCafe:arcCentre);
      const range=row===3?150:220;
      if(Math.abs(eye.x-centre.x)>range||Math.abs(eye.z-centre.z)>range){fleet.delete(i);continue;}
      let v=fleet.get(i),route=v?.route??options[0];
      const id="traffic-"+(i+1),type=i%3,spec=fleetSpec(type,i*13+3,false);
      const cursor=v?v.cursor:(time/1000+(row<0?i*37:i*16))%period;
      const next=(cursor+(v?dt:0))%period;
      if((!v||row===3&&next<cursor)&&occupied.length){
        const free=options.find(option=>{
          const slot=option.at(11);
          return !occupied.some(q=>q.spec&&Math.abs(slot.x-q.x)<6&&Math.abs(slot.z-q.z)<6&&
            overheadClear(q,slot)&&overlap(slot,spec,q,q.spec,.18));
        });
        if(!free){if(!v)continue;route=v.route;}
        else route=free;
      }
      const pose=route.at(next);
      const blocked=q=>q!==v?.car&&Math.abs(q.x-pose.x)<6&&Math.abs(q.z-pose.z)<6&&q.spec&&
        overheadClear(q,pose)&&overlap(pose,spec,q,q.spec,.08);
      if(!v){
        if(occupied.some(blocked)||[...fleet.values()].some(b=>blocked(b.car)))continue;
        const person=residents.driver(id,8108+i*89,time,eye);
        if(!person)continue;
        const motorist={id:person.id,serial:person.serial,look:person.look,character:person.character,coat:person.coat};
        const car={id,ambient:true,parking:true,motorist,type,spec,cab:false,paintIndex:i*13+3,turn:0};
        v={car,cursor,wait:1,route};fleet.set(i,v);
      }
      ids.add(id);
      const p=v.car;
      v.rolling=time-p.rollAt<rollDuration;
      // A backing driver needs the entire turn, including the front swing,
      // before leaving the bay. Queue through traffic outside that space.
      const peers=fleet.values();
      const backing=a=>a.speed<0;
      const pullingOut=backing(pose)&&!backing(route.at(cursor));
      function reservedBy(b){
        if(b===v||row===3||b.route.row===3)return false;
        const other=b.route.at(b.cursor);
        if(other.park!=null)return false;
        if(row<0)return pullingOut;
        if(pose.park!=null)return false;
        if(row===0&&b.route.row>0&&pose.x< -11557&&pose.x> -11565&&pose.z<3172&&
           b.x> -11579&&b.x< -11560&&b.z>3159&&b.z<3177)return true;
        if(pullingOut&&backing(other))return true;
        if(!pullingOut&&(backing(pose)||!backing(other)))return false;
        const bay=arcBay(pullingOut?row:b.route.row,pullingOut?route.bay:b.route.bay);
        const q=pullingOut?b.car:pose;
        const aisle=(pullingOut?row:b.route.row)===0?3170:3152;
        return q.x>bay.x-4&&q.x<bay.x+(pullingOut?16:9)&&Math.abs(q.z-aisle)<6;
      }
      let wait=v.rolling||p.impactUntil>time||occupied.some(blocked);
      if(!wait)for(const b of peers)if(reservedBy(b)||blocked(b.car)){wait=true;break;}
      if(!wait){v.cursor=next;v.route=route;}
      const a=wait?route.at(cursor):pose;
      const speed=wait?0:a.speed,theta=a.heading*rad;
      v.x=a.x;v.z=a.z;v.speed=Math.abs(speed);
      p.x=v.x+(v.drift?.x??0);p.z=v.z+(v.drift?.z??0);p.h=v.h=drivingHeight(p.x,p.z);
      const change=(a.heading-(p.heading??a.heading)+540)%360-180;
      const yaw=Math.max(-dt*98,Math.min(dt*98,change))*rad;
      p.turn+=((speed?Math.max(-.56,Math.min(.56,yaw*spec.axle/(dt*speed||1))):0)-p.turn)*Math.min(1,dt*9);
      p.heading=((p.heading??a.heading)+yaw/rad+360)%360;p.vx=Math.sin(theta)*speed;p.vz=-Math.cos(theta)*speed;p.speed=v.speed;
      p.walk=a.park!=null?walkOutside(p,a.park,a.stay,row===3):null;
      const hazard=v.rolling||time<p.impactUntil||a.speed<0||
        a.park!=null&&(a.park<2||a.stay-a.park<2);
      // The parking spline uses the same clockwise heading as street cars.
      if(!hazard&&a.park==null&&Math.abs(change)>1){
        v.turnUntil=time+680;v.signalSide=change>0?2:1;
      }
      p.indicator=hazard?3:a.park==null&&time<v.turnUntil?v.signalSide:0;
      p.braking=!p.walk&&(wait||v.speed<.65);
      p.motorist.action=p.walk?"walk":v.rolling||time<p.impactUntil?"impact":a.park!=null?"park":speed<0?"reverse":"drive";
      live.push(v);
    }
    return live;
  };
}
function overheadClear(q,pose){return q.h==null||Math.abs(q.h-drivingHeight(pose.x,pose.z))<2.6;}
