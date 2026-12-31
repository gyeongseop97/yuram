import {rollDuration} from "../public/daegu-roll.js";
import {carSpec,carSpecs,carBoardDistance,carBoardSpeed} from "../public/daegu-car.js";

// Boarding is one statement in the room transaction. Two requests for the
// last free seat cannot both reserve it. A new hire invalidates old tickets.
const seatLimit="CASE json_extract(d.avatar,'$.daeguRide.model') "+
  Object.entries(carSpecs).map(([model,spec])=>"WHEN '"+model+"' THEN "+spec.capacity).join(" ")+" ELSE 0 END";
const squared=(field,relative=false)=>{
  const term="(coalesce(json_extract(d.avatar,'$."+field+"'),0)"+
    (relative?"-json_extract(walkers.avatar,'$."+field+"')":"")+")";
  return term+"*"+term;
};
// A passenger action must refer to the *existing* ticket. Never infer a seat
// from an untrusted avatar in the same sync packet.
export function validCabinAction(ride,{driver,start,seat,pane}){
  if(ride==null)return seat===undefined&&pane===undefined;
  if(ride.kind!=="car"||!ride.driver||ride.driver!==driver||ride.start!==start)return false;
  return seat===undefined?typeof pane==="boolean":
    pane===undefined&&Number.isInteger(seat)&&seat>0&&seat<carSpec(ride.model).capacity;
}
function cabinAction(db,{room,id,key,driver,start,online,now=Date.now(),seat,pane}){
  const changing=seat!==undefined;
  // The target seat is checked and assigned atomically, just like boarding.
  // A denied move must preserve the original ticket and window state.
  const available=changing?`
        AND ?<${seatLimit}
        AND ${squared("vx")}+${squared("vy")}<=?
        AND NOT EXISTS (
          SELECT 1 FROM walkers p WHERE p.room=d.room AND p.id<>walkers.id AND p.updated>=?
            AND json_extract(p.avatar,'$.daeguRide.driver')=d.id
            AND json_extract(p.avatar,'$.daeguRide.start')=?
            AND json_extract(p.avatar,'$.daeguRide.seat')=?)`:"";
  const value=changing?"'$.daeguRide.seat',?":"'$.daeguRide.pane',json(?)";
  return db.prepare(`
    UPDATE walkers SET avatar=json_set(avatar,${value})
    WHERE room=? AND id=? AND player_key=? AND updated>=?
      AND json_extract(avatar,'$.daeguRide.kind')='car'
      AND json_extract(avatar,'$.daeguRide.driver')=?
      AND json_extract(avatar,'$.daeguRide.start')=?
      AND EXISTS (
        SELECT 1 FROM walkers d WHERE d.room=walkers.room AND d.id=? AND d.updated>=?
        AND d.player_key IS NOT NULL AND json_extract(d.avatar,'$.daeguRide.kind')='car'
        AND json_extract(d.avatar,'$.daeguRide.driver') IS NULL
        AND json_extract(d.avatar,'$.daeguRide.start')=?
        AND json_extract(d.avatar,'$.daeguRide.model')=json_extract(walkers.avatar,'$.daeguRide.model')
        AND coalesce(json_extract(d.avatar,'$.daeguRide.rollAt'),0)<=?
        ${available})
  `).bind(changing?seat:JSON.stringify(pane),room,id,key,online,driver,start,driver,online,start,now-rollDuration,
    ...(changing?[seat,carBoardSpeed**2,online,start,seat]:[]));
}
export function boardCar(db,request){
  if(request.seat!==undefined||request.pane!==undefined)return cabinAction(db,request);
  const {room,id,key,driver,start,online,now=Date.now()}=request;
  return db.prepare(`
    UPDATE walkers SET avatar=json_set(avatar,'$.daeguRide',json((
      SELECT json_set(json_extract(d.avatar,'$.daeguRide'),'$.driver',d.id,'$.seat',s.n,
        '$.pane',json(CASE WHEN json_extract(d.avatar,'$.daeguRide.controls') & 8 THEN 'true' ELSE 'false' END))
      FROM walkers d CROSS JOIN (SELECT 1 AS n UNION ALL SELECT 2 UNION ALL SELECT 3) s
      WHERE d.room=walkers.room AND d.id=? AND d.id<>walkers.id AND d.updated>=?
        AND d.player_key IS NOT NULL AND json_extract(d.avatar,'$.daeguRide.kind')='car'
        AND json_extract(d.avatar,'$.daeguRide.driver') IS NULL
        AND coalesce(json_extract(d.avatar,'$.daeguRide.rollAt'),0)<=?
        AND json_extract(d.avatar,'$.daeguRide.start')=? AND s.n<${seatLimit}
        AND ${squared("vx")}+${squared("vy")}<=?
        AND ${squared("x",true)}+${squared("y",true)}<=?
        AND NOT EXISTS (
          SELECT 1 FROM walkers p WHERE p.room=d.room AND p.id<>walkers.id AND p.updated>=?
            AND json_extract(p.avatar,'$.daeguRide.driver')=d.id
            AND json_extract(p.avatar,'$.daeguRide.start')=?
            AND json_extract(p.avatar,'$.daeguRide.seat')=s.n)
      ORDER BY s.n LIMIT 1
    )))
    WHERE room=? AND id=? AND player_key=? AND updated>=?
      AND json_extract(avatar,'$.bus') IS NULL AND json_extract(avatar,'$.seat') IS NULL
      AND json_extract(avatar,'$.daeguRide') IS NULL AND json_extract(avatar,'$.bikeRide') IS NULL
      AND (json_extract(avatar,'$.bike') IS NULL OR json_extract(avatar,'$.bike.parked') IS NOT NULL)
      AND NOT EXISTS(SELECT 1 FROM handholds h WHERE h.room=walkers.room AND h.accepted IS NOT NULL
        AND (h.leader=walkers.id OR h.follower=walkers.id))
  `).bind(driver,online,now-rollDuration,start,carBoardSpeed**2,carBoardDistance**2,online,start,room,id,key,online);
}
export function positionPassengers(avatars,online){
  for(const [id,p] of avatars){
    const ticket=p.daeguRide;
    if(ticket?.kind!=="car"||!ticket.driver)continue;
    const host=avatars.get(ticket.driver),ride=host?.daeguRide;
    if(!online.has(id)||!online.has(ticket.driver)||ride?.kind!=="car"||ride.driver||
       ride.start!==ticket.start||ride.model!==ticket.model||ride.id!==ticket.id||
       ticket.seat<1||ticket.seat>=carSpec(ride.model).capacity){
      delete p.daeguRide;p.vx=p.vy=0;continue;
    }
    Object.assign(p,{x:host.x,y:host.y,heading:host.heading,vx:host.vx??0,vy:host.vy??0,
      running:false,blocked:false,groundSit:false,daeguRide:{...ride,driver:ticket.driver,seat:ticket.seat,pane:ticket.pane??!!(ride.controls&8)}});
  }
}
