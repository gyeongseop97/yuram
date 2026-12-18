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
export function boardCar(db,{room,id,key,driver,start,online,now=Date.now()}){
  return db.prepare(`
    UPDATE walkers SET avatar=json_set(avatar,'$.daeguRide',json((
      SELECT json_set(json_extract(d.avatar,'$.daeguRide'),'$.driver',d.id,'$.seat',s.n)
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
      running:false,blocked:false,groundSit:false,daeguRide:{...ride,driver:ticket.driver,seat:ticket.seat}});
  }
}
