import {inDaeguSpace} from "./region-coordinates.js";
import {npcLink} from "./npc-link.js";
import {trafficLink} from "./traffic-link.js";
import {receiveArcade} from "./arcade-presence.js";
import {maxGlideSpeed} from "./glide-pose.js";
import {carSpec} from "./daegu-car.js";
import {isRiverRide,rentalFleet as riverFleet} from "./daegu-river.js";
import {blendBoarding} from "./boarding-motion.js";
import {boardingHeight,boardingStep} from "./park-boarding.js";

function recentMovement(pose,age,limit){
  return pose&&age<limit&&(pose.blocked||Math.hypot(pose.vx,pose.vy)>.04);
}

// World interactions use reliable room updates. Position and arcade samples can overtake one another.
export function createMotionStream(request){
  let owner=null,next=0,inflight=0,sequence=0,lastKey="",lastSend=-Infinity,healthyUntil=0,wasActive=false;
  let lastReply=-Infinity,failures=0;
  return {
    healthy:now=>now<healthyUntil,
    tick({visit,people,me,now,clock,active,arcadePacket}){
      if(owner!==visit){
        trafficLink.reset(visit.id);npcLink.reset(visit.id);
        owner=visit;next=0;inflight=0;sequence=Date.now()*1000;lastKey="";healthyUntil=0;
        lastSend=lastReply=-Infinity;failures=0;wasActive=false;
      }
      if(now<next||inflight>=2)return;
      if(!people.size){npcLink.nearby(people,me,clock);return;}
      let nearby=false,remoteActive=false,traffic=false;
      const city=inDaeguSpace(me);
      for(const peer of people.values()){
        const gap=Math.hypot(peer.position.x-me.x,peer.position.y-me.y);
        if(city&&gap<325)traffic=true;
        if(gap>108)continue;
        nearby=true;
        const last=peer.live?.frames.at(-1),sample=peer.sample;
        remoteActive||=Boolean(peer.stepping||peer.arcade||currentArcade(peer,clock)||
          recentMovement(last,clock-last?.at,1400)||recentMovement(sample?.avatar,clock-sample?.at,2400));
      }
      if(city)npcLink.nearby(people,me,clock);
      if(!nearby&&!traffic){next=now+500;return;}
      const {x,y,heading,vx,vy,running,blocked}=me,arcade=arcadePacket();
      const inMotion=Boolean(active||arcade||remoteActive||traffic);
      if(!inMotion&&!wasActive){next=now+150;return;}
      wasActive=inMotion;
      const parkStair=me.parkStair??null;
      const glide=me.coast?.mode==="glide"?me.coast.glide:null;
      const car=me.daeguRide?.kind==="car"?me.daeguRide:null;
      const river=isRiverRide(me.daeguRide)?me.daeguRide:null;
      const key=JSON.stringify([x,y,heading,vx,vy,running,blocked,arcade,parkStair,glide,car?.drift,car?.steer,river?.kind,river?.start,river?.steer]);
      const fleet=traffic?trafficLink.packet(clock,me):null;
      const bumps=traffic&&car&&!car.driver?npcLink.packet(clock):undefined;
      const crowd=traffic?npcLink.crowd(clock):undefined;
      const send=bumps||crowd&&now-lastSend>=320||key!==lastKey||now-lastSend>=1000||fleet&&(fleet.cars.length||fleet.hits.length||now-lastSend>=640);
      next=now+(car||river?120:arcade||traffic?150:220);
      const motion={x,y};
      if(traffic)Object.assign(motion,{traffic:true,npcs:true,crowdAt:npcLink.cursor(),impactStamp:npcLink.impactStamp});
      if(send&&!car?.driver&&!river?.driver){
        motion.frame={seq:++sequence,at:clock,heading,vx,vy,running:Boolean(running),blocked:Boolean(blocked),arcade,parkStair};
        if(fleet)motion.frame.traffic=fleet;
        if(bumps)motion.frame.bumps=bumps;
        if(crowd)motion.frame.crowd=crowd;
        if(glide)motion.frame.glide=glide;
        if(car)Object.assign(motion.frame,{car:car.model,steer:car.steer,drift:car.drift??0});
        if(river)Object.assign(motion.frame,{river:river.kind,start:river.start,steer:river.steer??0});
        lastKey=key;lastSend=now;
      }
      inflight++;
      request("/api/room",{room:visit.room,id:visit.id,key:visit.key,motion}).then(async response=>{
        if(!response.ok)throw Error();
        const reply=await response.json(),{frames,fleets}=reply;
        if(!Array.isArray(frames))throw Error();
        if(owner!==visit)return;
        const arrived=performance.now(),receivedAt=clock+arrived-now;
        if(traffic)npcLink.receive(reply,receivedAt);
        if(traffic&&fleets)for(const fleet of fleets)trafficLink.receive(fleet);
        if(now>lastReply){
          if(failures)next=Math.min(next,arrived+220);
          lastReply=now;failures=0;healthyUntil=arrived+1600;
        }
        for(const frame of frames){
          const peer=people.get(frame.id);
          if(!peer)continue;
          const live=peer.live??={frames:[],seq:0,arcade:null};
          if(frame.seq<=live.seq)continue;
          const previous=live.frames.at(-1);
          const gap=previous?frame.at-previous.at:0;
          const maxTravel=previous?.car&&frame.car?Math.max(7,gap*carSpec(frame.car).kph/3600+1):
            previous?.river&&riverFleet[frame.river]?Math.max(7,gap*riverFleet[frame.river].kph/3600+1):
            previous?.glide&&frame.glide?Math.max(7,gap*maxGlideSpeed/1000+1):7;
          if(previous&&(previous.river!==frame.river||previous.start!==frame.start||
            gap<=0||gap>1400||Math.hypot(frame.x-previous.x,frame.y-previous.y)>maxTravel)){
            live.frames.length=0;live.playAt=null;live.delay=null;live.interval=null;live.jitter=0;live.age=null;
          }
          const spacing=live.frames.length?Math.min(550,gap):220;
          live.interval=live.interval==null?spacing:live.interval+(spacing-live.interval)*.25;
          // Account for the age on arrival as well as the sender's update rate.
          const age=receivedAt-frame.at;
          const deviation=live.age==null?0:Math.min(170,Math.abs(age-live.age));
          live.age=age;
          live.jitter=(live.jitter??0)*.8+deviation*.2;
          const delay=Math.max(70,Math.min(430,age+live.interval*.65+Math.min(65,live.jitter*1.4)));
          live.delay=live.delay==null?delay:live.delay+(delay-live.delay)*.3;
          live.seq=frame.seq;live.frames.push(frame);
          if(live.frames.length>8)live.frames.shift();
          live.arcade=receiveArcade(live.arcade,frame.arcade,frame.at);
        }
      }).catch(()=>{
        if(owner!==visit||now<=lastReply)return;
        lastReply=now;failures++;healthyUntil=0;lastKey="";
        next=performance.now()+Math.min(3000,220*2**Math.min(4,failures-1));
        if(motion.frame)wasActive=true;
      }).finally(()=>{if(owner===visit)inflight--;});
    }
  };
}

export function currentArcade(peer,clock){
  const latest=peer.live?.frames.at(-1);
  return latest&&clock-latest.at<850?peer.live.arcade:peer.arcade;
}

export function drawLiveMotion(person,clock,seconds,projectionLimit){
  const live=person.live,frames=live?.frames,last=frames?.at(-1);
  if(!last)return false;
  const {avatar,position}=person;
  if((last.car||avatar.daeguRide?.kind==="car")&&last.car!==avatar.daeguRide?.model)return false;
  if((last.river||isRiverRide(avatar.daeguRide))&&(last.river!==avatar.daeguRide?.kind||
    last.start!==avatar.daeguRide?.start||avatar.daeguRide.driver))return false;
  if(avatar.seat!=null||avatar.groundSit||avatar.bikeRide||avatar.bus)return false;
  if((avatar.parkStair||position.parkStair)&&last.parkStair===undefined)return false;
  // A newer full update may have moved this player across a portal.
  if(person.sample.at>last.at&&(Math.hypot(avatar.x-last.x,avatar.y-last.y)>7||
     (avatar.parkStair||last.parkStair)&&Math.abs((boardingHeight(avatar)??0)-(boardingHeight(last)??0))>1))return false;
  const previous=frames.at(-2),interval=previous?last.at-previous.at:80;
  const spacing=live.interval??interval;
  const delay=live.delay??Math.max(55,Math.min(140,spacing*.88));
  // An older room snapshot cannot take over from a newer movement packet.
  if(clock-last.at>Math.max(750,Math.min(1400,delay+spacing*2))&&person.sample.at>=last.at)return false;
  const desired=clock-delay,elapsed=clock-live.clock;
  const renderAt=live.playAt==null||elapsed>500||elapsed<0?desired:
    live.playAt+Math.max(elapsed*.88,Math.min(elapsed*1.12,desired-live.playAt));
  live.playAt=renderAt;live.clock=clock;
  // If the last movement update was lost, a newer room snapshot
  // still gives us an exact stop. Interpolate to it on the same playback clock.
  const stop=person.sample;
  const stopping=stop.at>last.at&&renderAt>=last.at&&
    (avatar.blocked||!avatar.vx&&!avatar.vy)&&(!last.glide||avatar.coast?.mode!=="glide");
  let a=frames[0],b=a;
  for(const frame of frames){b=frame;if(frame.at>=renderAt)break;a=frame;}
  if(stopping){a=last;b=avatar;}
  const end=stopping?stop.at:b.at;
  const t=end>a.at?Math.max(0,Math.min(1,(renderAt-a.at)/(end-a.at))):0;
  if(a.glide&&b.glide&&avatar.coast?.mode==="glide"){
    const blend=(key,base=0)=>{
      const start=a.glide[key]??base;
      return start+((b.glide[key]??base)-start)*t;
    };
    person.drawnGlide={height:blend("height"),bank:blend("bank"),pitch:blend("pitch"),approach:blend("approach"),deployment:blend("deployment",1)};
    if(a.glide.landing!=null||b.glide.landing!=null&&t===1)
      Object.assign(person.drawnGlide,{landing:blend("landing"),water:b.glide.water,impact:b.glide.impact});
  }
  // Match the tyres to the interpolated vehicle, not a later room snapshot.
  if(last.car&&!avatar.daeguRide?.driver&&a.car&&b.car){
    const start=a.drift??0,steer=a.steer??avatar.daeguRide?.steer??0;
    const fade=Math.max(0,Math.min(1,(last.at+620-renderAt)/320));
    person.drawnCar={steer:steer+((b.steer??steer)-steer)*t,drift:(start+((b.drift??0)-start)*t)*fade};
  }
  if(last.river){
    const steer=a.steer??0;
    person.drawnRiver={start:last.start,steer:steer+((b.steer??avatar.daeguRide.steer??0)-steer)*t};
  }
  const ahead=Math.max(0,renderAt-last.at)/1000;
  const horizon=Math.max(.20,Math.min(.46,spacing*.00125));
  let lead=0;
  if(!stopping&&last===a&&!last.blocked&&ahead>0&&(last.vx||last.vy)){
    lead=Math.min(ahead,horizon)+.12*(1-Math.exp(-Math.max(0,ahead-horizon)/.12));
    // Check the unconfirmed part of the path once per packet, including the approach to walls.
    if(projectionLimit){
      if(live.checkedFrame!==last){
        live.checkedFrame=last;live.clearLead=projectionLimit(last,avatar,clock,horizon+.12);
      }
      lead=Math.min(lead,live.clearLead);
    }
  }
  const x=a.x+(b.x-a.x)*t+last.vx*lead,y=a.y+(b.y-a.y)*t+last.vy*lead;
  const oldX=position.x,oldY=position.y;
  const snap=Math.hypot(oldX-x,oldY-y)>7,easing=snap?1:1-Math.exp(-seconds*32);
  if(a.parkStair||b.parkStair||position.parkStair){
    let target=blendBoarding(a,b,t);
    if(lead&&last.parkStair){
      const stair=boardingStep(last,{x,y});
      if(stair!==false)target={x,y,parkStair:stair};
    }
    Object.assign(position,blendBoarding(position,target,easing));
  }else{
    position.x+=(x-position.x)*easing;position.y+=(y-position.y)*easing;
    position.parkStair=null;
  }
  const turn=(from,to)=>(to-from+540)%360-180;
  position.heading=(position.heading+turn(position.heading,a.heading+turn(a.heading,b.heading)*t)*easing+360)%360;
  person.stepping=stopping&&t===1?!!avatar.blocked:Boolean(ahead<horizon+.28&&(a.blocked||Math.hypot(a.vx,a.vy)>.04));
  person.running=person.stepping&&a.running;
  person.error.x=person.error.y=0;
  person.velocity.x=seconds>0&&!snap?(position.x-oldX)/seconds:0;
  person.velocity.y=seconds>0&&!snap?(position.y-oldY)/seconds:0;
  person.fresh=true;
  return true;
}
