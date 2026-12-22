import {clearSegment,distance,platformAt,loftStair} from "./layout.js";
import {JUMP_HEIGHT,jumpDuration,jumpLift,worldJumpFeet} from "./activities.js";
import {busSeatPose} from "./bus-network.js";
import {busAt} from "./raft-client.js";
import {canRideBikeSegment} from "./bike-movement.js";
import {isBikeDriver,isCycling} from "./sejong-bike.js";
import {drawLiveMotion} from "./motion-stream.js";
import {isRiverRide} from "./daegu-river.js";
import {HAND_SPACING} from "./social-events.js";
import {receiveArcade} from "./arcade-presence.js";
import {boardingStep,boardingHeight} from "./park-boarding.js";
import {blendBoarding} from "./boarding-motion.js";

export const normalize = angle => ((angle % 360) + 360) % 360;
export const angleDelta = (from,to) => normalize(to-from+180)-180;
export const hexCoat = color => "#"+color.toString(16).padStart(6,"0");
export const moving = avatar => Math.hypot(avatar.vx||0,avatar.vy||0) > .04;

export function receivePeople(people,rows,self,serverTime){
  const present=new Set();
  for(const row of rows){
    if(row.id===self)continue;
    present.add(row.id);
    const {avatar}=row;
    const at=row.updated??serverTime;
    let person=people.get(row.id);
    if(!person){
      person={id:row.id,position:{x:avatar.x,y:avatar.y,heading:avatar.heading??252,parkStair:avatar.parkStair??null},
        view:{...row.view},sample:{at,avatar},interval:120,error:{x:0,y:0},velocity:{x:0,y:0},fresh:false};
      people.set(row.id,person);
    }
    const previous=person.sample;
    if(at<previous.at)continue;
    const transitChanged=avatar.daeguRide?.kind!==previous.avatar.daeguRide?.kind||
      avatar.daeguRide?.start!==previous.avatar.daeguRide?.start;
    const rideChanged=transitChanged||avatar.bus?.index!==previous.avatar.bus?.index||avatar.bus?.seat!==previous.avatar.bus?.seat||
      avatar.bikeRide?.driver!==previous.avatar.bikeRide?.driver;
    if(at>previous.at||rideChanged){
      const interval=at-previous.at;
      // Track how often this walker's position really arrives. The render loop predicts
      // that far ahead, so a slow connection shows steady walking instead of stop-and-go.
      if(interval<=1200&&(moving(previous.avatar)||previous.avatar.blocked)){
        person.interval+=(Math.max(40,Math.min(700,interval))-person.interval)*.3;
      }
      person.sample={at,avatar};
      person.fresh=true;
    }
    if(rideChanged){
      if(transitChanged){
        // Do not blend a walking or pedalling packet across a boarding event.
        person.live=null;delete person.position.daeguRide;
      }
      Object.assign(person.position,{x:avatar.x,y:avatar.y,heading:avatar.heading??person.position.heading,parkStair:avatar.parkStair??null});
      person.error.x=person.error.y=person.velocity.x=person.velocity.y=0;
      person.fresh=false;
    }
    person.avatar=avatar;
    person.arcade=receiveArcade(person.arcade,avatar.arcade,at);
    person.targetView=row.view;
    person.nickname=row.nickname;
    person.coat=row.coat;
    person.available=row.handholdAvailable&&!avatar.bus&&!avatar.daeguRide&&!isCycling(avatar);
  }
  for(const id of people.keys())if(!present.has(id))people.delete(id);
}

function walkProjectionLimit(frame,avatar,clock,limit){
  if(avatar.daeguRide?.kind==="car"||isRiverRide(avatar.daeguRide))return Math.min(limit,.12);
  if(avatar.daeguRide?.kind==="boat")return Math.min(limit,.28);
  if(frame.parkStair||avatar.up||avatar.sport||isCycling(avatar)||avatar.coast&&avatar.coast.mode!=="walk"||
     jumpLift(avatar,clock)>0||loftStair(frame.x,frame.y)!=null)return limit;
  const feet=platformAt(frame.x,frame.y)+.19;
  for(const share of [1,.5,.25]){
    const lead=limit*share,to={x:frame.x+frame.vx*lead,y:frame.y+frame.vy*lead};
    if(clearSegment(frame,to,.36,feet))return lead;
  }
  return 0;
}

// Nearby walkers use timestamped movement packets. Room snapshots supply the fallback pose.
export function smoothPeople(people,seconds,serverTime,roundTrip=65,airStep,sampleRide){
  const lookEase=1-Math.exp(-seconds*19),turnEase=1-Math.exp(-seconds*13);
  const settle=Math.exp(-seconds/.24);
  // A report was already about half a round trip old when the server stamped it.
  const uplink=Math.min(.12,Math.max(0,roundTrip)*.0005);
  for(const person of people.values()){
    const {avatar,position,view,targetView,sample,error,velocity}=person;
    view.pan=normalize(view.pan+angleDelta(view.pan,targetView.pan)*lookEase);
    view.tilt+=(targetView.tilt-view.tilt)*lookEase;
    view.zoom+=(targetView.zoom-view.zoom)*lookEase;
    view.night=targetView.night;
    let localRide=avatar.daeguRide;
    const prev=position.daeguRide;
    if(localRide?.cabin&&prev?.unit===localRide.unit&&prev.chair==null&&localRide.chair==null){
      const t=1-Math.exp(-seconds*16);
      localRide={...localRide,u:prev.u+(localRide.u-prev.u)*t,v:prev.v+(localRide.v-prev.v)*t,
        face:normalize(prev.face+angleDelta(prev.face,localRide.face)*turnEase)};
    }
    const transit=localRide&&sampleRide?.(localRide,serverTime);
    if(transit)position.daeguRide={...localRide,h:transit.h};
    if(localRide?.cabin&&transit)Object.assign(position.daeguRide,{
      yaw:transit.yaw,offsetU:transit.offsetU,offsetV:transit.offsetV,seatHeight:transit.seatHeight});
    const ride=transit?.x!=null?{x:transit.x,y:transit.y,heading:transit.heading}:
      avatar.bus&&busSeatPose(busAt(avatar.bus.index,serverTime),avatar.bus.seat);
    if(ride){
      Object.assign(position,ride,{parkStair:null});
      error.x=error.y=velocity.x=velocity.y=0;
      person.fresh=person.running=false;person.stepping=!!transit?.walking;
      continue;
    }
    person.drawnGlide=null;
    person.drawnCar=null;
    person.drawnRiver=null;
    if(drawLiveMotion(person,serverTime,seconds,walkProjectionLimit)){
      if(transit&&!["platform","hall","metroPlatform"].includes(avatar.daeguRide.kind))person.stepping=person.running=false;
      continue;
    }
    const a=sample.avatar,seated=avatar.groundSit||avatar.seat!=null;
    const age=Math.max(0,(serverTime-sample.at)/1000);
    const travelling=!seated&&!a.blocked&&moving(a);
    const airborne=serverTime-(avatar.jump||0)<jumpDuration(avatar)+250;
    let goal=seated?avatar:a,predicting=false;
    if(travelling){
      // Predict up to the expected arrival of the next report, then ease to a stop.
      const horizon=Math.min(.95,Math.max(.28,person.interval*.0017+.12));
      const elapsed=age+uplink;
      const lead=elapsed<=horizon?elapsed:horizon+.16*(1-Math.exp(-(elapsed-horizon)/.16));
      predicting=elapsed<horizon+.35;
      const platform=platformAt(a.x,a.y);
      const feet=airborne&&avatar.vaultBase!=null?
        Math.max(platform,avatar.vaultBase+jumpLift(avatar,serverTime)):platform+(airborne?JUMP_HEIGHT:.19);
      const flight=worldJumpFeet(a,serverTime);
      for(const share of [1,.6,.3]){
        const guess={x:a.x+(a.vx||0)*lead*share,y:a.y+(a.vy||0)*lead*share};
        if(a.parkStair){
          const stair=boardingStep(a,guess);
          if(stair!==false){goal={...guess,parkStair:stair};break;}
        }else if(a.daeguRide?.kind==="car"||isRiverRide(a.daeguRide)){
          const dt=Math.min(.15,lead);
          goal={x:a.x+(a.vx??0)*dt,y:a.y+(a.vy??0)*dt};break;
        }else if(a.daeguRide?.kind==="boat"){
          const dt=Math.min(.28,lead);
          goal={x:a.x+a.vx*dt,y:a.y+a.vy*dt};break;
        }else if(a.coast?.mode==="glide"){
          goal=guess;break;
        }else if(airStep&&flight!=null){
          if(airStep(a,guess,flight)){goal=guess;break;}
        }else if(isBikeDriver(a)?canRideBikeSegment(a,guess):a.up||loftStair(a.x,a.y)!=null||clearSegment(a,guess,.36,feet)){
          goal=guess;break;
        }
      }
    }
    const gap=distance(position,goal.x,goal.y);
    let nextX,nextY;
    if(gap>7||seconds<=0){
      nextX=goal.x;nextY=goal.y;error.x=error.y=0;velocity.x=velocity.y=0;
    }else if(position.parkStair||goal.parkStair){
      const next=blendBoarding(position,goal,1-Math.exp(-seconds*16));
      nextX=next.x;nextY=next.y;position.parkStair=next.parkStair;error.x=error.y=0;
      velocity.x=(nextX-position.x)/seconds;velocity.y=(nextY-position.y)/seconds;
    }else{
      if(person.fresh){
        // Keep last frame's motion and absorb the correction gradually.
        error.x=position.x+velocity.x*seconds-goal.x;
        error.y=position.y+velocity.y*seconds-goal.y;
      }else{
        error.x*=settle;error.y*=settle;
      }
      nextX=goal.x+error.x;nextY=goal.y+error.y;
      velocity.x=(nextX-position.x)/seconds;velocity.y=(nextY-position.y)/seconds;
    }
    person.fresh=false;
    const moved=Math.hypot(nextX-position.x,nextY-position.y);
    if(gap>7||seconds<=0)position.parkStair=goal.parkStair??null;
    position.x=nextX;position.y=nextY;
    const facing=(seated?avatar.heading:a.heading)??targetView.pan;
    const turn=angleDelta(position.heading,facing);
    position.heading=Math.abs(turn)<.04?facing:normalize(position.heading+turn*turnEase);
    const speed=seconds>0?moved/seconds:0;
    person.stepping=Boolean(!seated&&!transit&&(predicting||a.blocked&&age<1.2||speed>.45));
    person.running=Boolean(person.stepping&&a.running);
  }
}

export function handPosition(leader,side){
  const angle=(leader.heading??252)*Math.PI/180;
  // Side 0 is the space directly behind the carrier, including while turning.
  if(side===0)return {x:leader.x-.33*Math.sin(angle),y:leader.y+.33*Math.cos(angle),heading:leader.heading??252};
  return {x:leader.x+Math.cos(angle)*side*HAND_SPACING,y:leader.y+Math.sin(angle)*side*HAND_SPACING,heading:leader.heading??252};
}

// A companion may be on the other side of the same XY point, several flights
// above or below. Walk the short hand span on the actual connected treads.
export function handStep(from,to){
  if(!from.parkStair&&!to.parkStair)return clearSegment(from,to)?{...to,parkStair:null}:null;
  const travel=Math.hypot(to.x-from.x,to.y-from.y);
  if(travel>7)return null;
  const count=Math.max(1,Math.ceil(travel/.28));
  let previous=from;
  for(let i=1;i<=count;i++){
    const next={x:from.x+(to.x-from.x)*i/count,y:from.y+(to.y-from.y)*i/count};
    const stair=boardingStep(previous,next);
    if(stair===false||!stair&&!clearSegment(previous,next))return null;
    previous={...next,parkStair:stair};
  }
  if("parkStair" in to&&Math.abs((boardingHeight(previous)??0)-(boardingHeight(to)??0))>.18)return null;
  return {...to,parkStair:previous.parkStair};
}

export function handSide(leader,follower){
  if(leader.groundSit||follower.groundSit||leader.seat!=null||follower.seat!=null||leader.bus||follower.bus||isCycling(leader)||isCycling(follower)||distance(leader,follower.x,follower.y)>2.4||
     !handStep(leader,{...follower,parkStair:follower.parkStair??null}))return 0;
  const options=[-1,1].map(side=>({side,point:handPosition(leader,side)}))
    .filter(({point})=>{const footing=handStep(leader,point);return footing&&handStep(follower,footing);})
    .sort((a,b)=>distance(follower,a.point.x,a.point.y)-distance(follower,b.point.x,b.point.y));
  return options[0]?.side||0;
}

export function pairFits(from,to,side){
  const a=handPosition(from,side),b=handPosition(to,side);
  if(!from.parkStair&&!to.parkStair)return clearSegment(to,b)&&clearSegment(a,b);
  const previous=handStep(from,a),next=handStep(to,b);
  return Boolean(previous&&next&&handStep(previous,next));
}
