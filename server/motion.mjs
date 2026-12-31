import {hillVelocityAllowance} from "../public/outdoor-sports.js";
import {inGameWorld} from "../public/world-extent.js";
import {inCoastSpace,inDaeguSpace} from "../public/region-coordinates.js";
import {carSpec,validCarModel} from "../public/daegu-car.js";
import {rentalFleet as riverFleet} from "../public/daegu-river.js";
import {maxGlideSpeed,validGlidePose} from "../public/glide-pose.js";
import {boardingHeight} from "../public/park-boarding.js";
import {cleanArcadeActivity} from "./room-arcade.mjs";
import {ensureSocialTables} from "../database/social-schema.mjs";

import {validImpact,validCrowd} from "../public/npc-wire.js";

const within=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;
// A compact, bounded snapshot of nearby public traffic only. No names,
// appearance objects, arbitrary strings or client-selected owner IDs.
function validTraffic(t,x,y,at,car){
  if(!Array.isArray(t?.cars)||t.cars.length>36||!Array.isArray(t.hits)||t.hits.length>8)return false;
  const ids=new Set(),code=n=>Number.isSafeInteger(n)&&n>0&&n<1e12;
  for(const r of t.cars){
    if(!Array.isArray(r)||r.length!==13&&r.length!==19||!r.every(Number.isSafeInteger)||
      !code(r[0])||ids.has(r[0])||Math.hypot(r[1]/100+50000-x,r[2]/100+40000-y)>161||
      Math.abs(r[3])>100000||Math.abs(r[4])>10800||Math.hypot(r[5],r[6])>11000||
      Math.abs(r[7])>70||!within(r[8],0,4095)||((r[8]>>4)&7)>6||((r[8]>>9)&3)>2||(r[8]&3)>2||!within(r[9],0,4194303)||
      !within(r[10],0,100000)||Math.abs(r[11])>2402||!within(r[12],0,3000))return false;
    if(r.length===19&&(Math.hypot(r[13],r[14],r[15])>3000||Math.abs(r[16])>14400||
        !within(r[17],0,100)||!within(r[18],0,1)))return false;
    ids.add(r[0]);
  }
  for(const hit of t.hits){
    if(!car||!Array.isArray(hit)||hit.length!==6||!hit.every(Number.isSafeInteger)||!code(hit[0])||
      !within(hit[1],at-1200,at+80)||Math.hypot(hit[2],hit[3])>11000||Math.abs(hit[4])>1||!within(hit[5],0,1))return false;
  }
  return true;
}
const authenticated="SELECT 1 FROM walkers WHERE room=? AND id=? AND player_key=? AND updated>=?";
export async function exchangeMotion(db,{room,id,key,motion},now){
  if(!key||!motion||!Number.isFinite(motion.x)||!Number.isFinite(motion.y)||!inGameWorld(motion))return null;
  const {x,y,frame}=motion,queryArgs=[room,id,key,now-15000];
  const operations=[];
  const traffic=motion.traffic===true&&inDaeguSpace(motion),radius=traffic?325:110;
  const npcs=traffic&&motion.npcs===true;
  await ensureSocialTables(db);
  if(frame!=null){
    const {seq,heading,vx,vy,running,blocked,at}=frame;
    const glide=frame.glide;
    if(glide!=null&&(!inCoastSpace(motion)||!validGlidePose(glide)))return null;
    const {car,river,start}=frame;
    if(river!==undefined&&(car!=null||glide!=null||!inDaeguSpace(motion)||typeof river!=="string"||
       !Object.hasOwn(riverFleet,river)||!within(start,0,9999999999999)||!within(frame.steer,-1,1)||
       Math.hypot(vx,vy)>riverFleet[river].kph/3.6+.001))return null;
    if(frame.drift!==undefined&&(!car||!within(frame.drift,0,1)))return null;
    if(frame.steer!==undefined&&!river&&(!car||!within(frame.steer,-.61,.61)))return null;
    if(car!=null&&(!inDaeguSpace(motion)||!validCarModel(car)||Math.hypot(vx,vy)>carSpec(car).kph/3.6+.001))return null;
    const limit=car?carSpec(car).kph/3.6:river?riverFleet[river].kph/3.6:glide?maxGlideSpeed:Math.max(16,hillVelocityAllowance(motion));
    if(!Number.isSafeInteger(seq)||seq<=0||!within(at,now-5000,now+2000)||!within(heading,0,360)||
       !within(vx,-limit,limit)||!within(vy,-limit,limit)||typeof running!=="boolean"||typeof blocked!=="boolean")return null;
    const arcade=frame.arcade&&cleanArcadeActivity({x,y,arcade:frame.arcade});
    if(frame.arcade&&!arcade)return null;
    const stair=frame.parkStair;
    if(stair!=null&&boardingHeight({x,y,parkStair:stair})==null)return null;
    const fleet=traffic&&validTraffic(frame.traffic,x,y,at,car)?{cars:frame.traffic.cars,hits:frame.traffic.hits}:null;
    const crowd=npcs&&validCrowd(frame.crowd,x,y,at)?frame.crowd:undefined;
    const packet=JSON.stringify({crowd,...(fleet?{traffic:fleet}:{}),x,y,heading,vx,vy,running,blocked,at:Math.min(at,now),arcade:arcade||null,
      ...(car?{car,steer:frame.steer,drift:frame.drift}:null),
      ...(river?{river,start,steer:frame.steer}:null),
      ...(glide?{glide:{height:glide.height,bank:glide.bank,pitch:glide.pitch??0,approach:glide.approach,deployment:glide.deployment,
        landing:glide.landing,water:glide.water,impact:glide.impact}}:{}),parkStair:stair==null?stair:{id:stair.id,at:stair.at}});
    const driver=car||river?" AND json_extract(avatar,'$.daeguRide.driver') IS NULL":"";
    const rideCheck=car?" AND json_extract(avatar,'$.daeguRide.kind')='car' AND json_extract(avatar,'$.daeguRide.model')=?":
      river?" AND json_extract(avatar,'$.daeguRide.kind')=? AND json_extract(avatar,'$.daeguRide.start')=?":"";
    operations.push(db.prepare(`INSERT INTO motion_frames(room,player,seq,updated,x,y,packet)
      SELECT ?,?,?,?,?,?,? WHERE EXISTS (${authenticated}${driver}${rideCheck})
      ON CONFLICT(room,player) DO UPDATE SET seq=excluded.seq,updated=excluded.updated,
        x=excluded.x,y=excluded.y,packet=excluded.packet WHERE excluded.seq>motion_frames.seq`)
      .bind(room,id,seq,now,x,y,packet,...queryArgs,...(car?[car]:river?[river,start]:[])));
    // The driver's accepted sequence is the only source of throws. First
    // contact wins even if two vehicles or out-of-order retries overlap.
    if(npcs&&car&&Array.isArray(frame.bumps)&&frame.bumps.length<=16){
      const hits=frame.bumps.filter(r=>validImpact(r,x,y,at,now));
      if(hits.length)operations.push(db.prepare(`INSERT INTO npc_impacts(room,npc,at,x,y,packet)
        SELECT ?,json_extract(value,'$[0]'),json_extract(value,'$[1]'),
          50000+json_extract(value,'$[2]')/100.0,40000+json_extract(value,'$[3]')/100.0,value
        FROM json_each(?) WHERE EXISTS (SELECT 1 FROM motion_frames
          WHERE room=? AND player=? AND seq=? AND updated=? AND packet=?)
          AND EXISTS (${authenticated}${driver}${rideCheck})
        ON CONFLICT(room,npc) DO UPDATE SET at=excluded.at,x=excluded.x,y=excluded.y,packet=excluded.packet
        WHERE excluded.at>npc_impacts.at+CASE WHEN abs(json_extract(npc_impacts.packet,'$[8]'))=1 THEN 1100 ELSE 2700 END`)
        .bind(room,JSON.stringify(hits),room,id,seq,now,packet,...queryArgs,car));
    }
  }
  if(npcs)operations.push(db.prepare(`SELECT packet FROM npc_impacts WHERE room=? AND at>=?
    AND x BETWEEN ? AND ? AND y BETWEEN ? AND ? AND EXISTS (${authenticated})
    ORDER BY at DESC,npc LIMIT 48`).bind(room,now-6250,x-105,x+105,y-105,y+105,...queryArgs));
  operations.push(db.prepare(`SELECT player,seq,packet FROM motion_frames WHERE room=? AND updated>=?
    AND player<>? AND x BETWEEN ? AND ? AND y BETWEEN ? AND ? AND EXISTS (${authenticated})
    ORDER BY (x-?)*(x-?)+(y-?)*(y-?) LIMIT 48`).bind(room,now-2500,id,x-radius,x+radius,y-radius,y+radius,...queryArgs,x,x,y,y));
  const results=await db.batch(operations),rows=results.at(-1).results;
  let source;
  const frames=[],fleets=[];
  for(const row of rows){
    const {traffic:batch,crowd,...pose}=JSON.parse(row.packet);
    if(npcs&&crowd&&row.player<id&&now-crowd[0]<950&&
       (pose.x-x)**2+(pose.y-y)**2<75**2&&(!source||row.player<source.id))
      source={id:row.player,at:crowd[0],rows:crowd[1]};
    const seq=row.seq;
    if(traffic&&batch&&now-pose.at<1450)fleets.push({id:row.player,seq,x:pose.x,y:pose.y,at:pose.at,traffic:batch});
    if(Math.abs(pose.x-x)<=110&&Math.abs(pose.y-y)<=110)frames.push({id:row.player,seq,...pose});
  }
  if(npcs){
    // Only the set of active contacts changes the reply. A driver still
    // gets an acknowledgement even when retrying a conflicting hit.
    const hits=results.at(-2).results;
    const stamp=hits.length?hits.map(r=>r.packet).reduce((hash,value)=>{
      for(let i=0;i<value.length;i++)hash=Math.imul(hash^value.charCodeAt(i),16777619);
      return hash;
    },2166136261):0;
    const impacts=hits.length&&(stamp!==motion.impactStamp||frame?.bumps)?hits.map(r=>JSON.parse(r.packet)):[];
    return {frames,fleets,...(impacts.length?{impacts,impactStamp:stamp}:{}),...(source&&source.at!==motion.crowdAt?{crowd:source}:{})};
  }
  return traffic?{frames,fleets}:{frames};
}
