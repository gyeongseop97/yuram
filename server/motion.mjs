import {hillVelocityAllowance} from "../public/outdoor-sports.js";
import {inGameWorld} from "../public/world-extent.js";
import {inCoastSpace,inDaeguSpace} from "../public/region-coordinates.js";
import {carSpec,validCarModel} from "../public/daegu-car.js";
import {riverFleet} from "../public/daegu-river.js";
import {maxGlideSpeed,validGlidePose} from "../public/glide-pose.js";
import {boardingHeight} from "../public/park-boarding.js";
import {cleanArcadeActivity} from "./room-arcade.mjs";
import {ensureSocialTables} from "../database/social-schema.mjs";

const within=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;
const authenticated="SELECT 1 FROM walkers WHERE room=? AND id=? AND player_key=? AND updated>=?";
export async function exchangeMotion(db,{room,id,key,motion},now){
  if(!key||!motion||!Number.isFinite(motion.x)||!Number.isFinite(motion.y)||!inGameWorld(motion))return null;
  const {x,y,frame}=motion,queryArgs=[room,id,key,now-15000];
  const operations=[];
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
    const packet=JSON.stringify({x,y,heading,vx,vy,running,blocked,at:Math.min(at,now),arcade:arcade||null,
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
  }
  operations.push(db.prepare(`SELECT player,seq,packet FROM motion_frames WHERE room=? AND updated>=?
    AND player<>? AND x BETWEEN ? AND ? AND y BETWEEN ? AND ? AND EXISTS (${authenticated})
    ORDER BY (x-?)*(x-?)+(y-?)*(y-?) LIMIT 48`).bind(room,now-2500,id,x-110,x+110,y-110,y+110,...queryArgs,x,x,y,y));
  const rows=(await db.batch(operations)).at(-1).results;
  return {frames:rows.map(row=>({id:row.player,seq:row.seq,...JSON.parse(row.packet)}))};
}
