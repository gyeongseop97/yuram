import {slideArrivalTime} from "../public/beach-slide-motion.js";
import {canBoard} from "../public/park-boarding.js";
import {turnCup} from "../public/cup-handle.js";
import {advanceCars,boardingDelay,newRide,rideCapacity,rideDefinitions} from "../public/amusement-session.js";

import {wheelDock,wheelLap,wheelExitAt} from "../public/park-wheel.js";

const ready=new WeakMap();
const onlineMs=12000;
const validToken=value=>typeof value==="string"&&/^[a-f0-9]{32}$/.test(value);
export function validAmusement(command){
  if(!validToken(command?.id)||!rideDefinitions.has(command.kind))return false;
  if(command.action==="join"&&command.kind==="wheel"&&command.pass!==undefined&&!Number.isSafeInteger(command.pass))return false;
  if(command.action==="join")return command.seat===undefined||
    Number.isInteger(command.seat)&&command.seat>=0&&command.seat<rideCapacity[command.kind];
  if(!validToken(command.ticket))return false;
  return command.action==="hands"&&typeof command.raised==="boolean"||command.action==="leave"||command.action==="spin"&&command.kind==="cups"&&(command.delta===undefined||Number.isFinite(command.delta)&&Math.abs(command.delta)<=Math.PI*2)||command.action==="drive"&&command.kind==="bumper"&&
    [command.throttle,command.steer].every(value=>[-1,0,1].includes(value))&&Number.isSafeInteger(command.seq)&&command.seq>0;
}
export function ensureAmusement(db){
  if(!ready.has(db))ready.set(db,db.prepare(`CREATE TABLE IF NOT EXISTS room_amusement
    (room TEXT PRIMARY KEY, revision INTEGER NOT NULL, updated INTEGER NOT NULL, state TEXT NOT NULL)`).bind().all()
    .catch(error=>{ready.delete(db);throw error;}));
  return ready.get(db);
}
export const selectAmusement=(db,room)=>db.prepare("SELECT revision,state FROM room_amusement WHERE room=?").bind(room);
export const pruneAmusement=(db,now)=>db.prepare("DELETE FROM room_amusement WHERE updated<?").bind(now-86400000);

function atGate(actor,kind,now){
  if(!actor||actor.updated<now-onlineMs)return false;
  const avatar=JSON.parse(actor.avatar),ride=rideDefinitions.get(kind);
  return canBoard(ride,avatar)&&!avatar.bus&&!avatar.bikeRide&&
    !(avatar.bike&&!avatar.bike.parked)&&avatar.seat==null&&!avatar.groundSit;
}
function updateDispatch(ride,now){
  if(ride.kind==="wheel"||ride.dispatched||!ride.riders.some(p=>p.npc))return false;
  if(!ride.waitingForRiders&&now>=ride.starts){ride.dispatched=true;return true;}
  if(ride.riders.length<5){
    if(ride.waitingForRiders)return false;
    ride.waitingForRiders=true;
    ride.starts=ride.ends=Number.MAX_SAFE_INTEGER;
  }else if(ride.waitingForRiders){
    delete ride.waitingForRiders;
    ride.starts=now+boardingDelay;
    ride.ends=ride.starts+rideDefinitions.get(ride.kind).duration*1000;
  }else return false;
  if(ride.cars)ride.tick=ride.starts;
  return true;
}
function settle(state,actors,now){
  let changed=false;
  state.rides=state.rides.filter(ride=>{
    if(ride.ends<=now){changed=true;return false;}
    advanceCars(ride,now);
    ride.riders=ride.riders.filter(rider=>{
      // An admitted slide rider is carried to the pool independently of their last walking position.
      const launchedSlide=ride.kind.startsWith("beach-")&&now>=ride.starts;
      if(rider.npc?(!rider.leaves||now<rider.leaves):launchedSlide||atGate(actors.get(rider.id),ride.kind,now))return true;
      changed=true;return false;
    });
    if(updateDispatch(ride,now))changed=true;
    return ride.riders.length>0;
  });
  return changed;
}
// Admit a small party on a staggered timetable while somebody visits this part of the park.
function admitVisitors(state,actors,now){
  const slot=Math.floor(now/18000);
  if(state.visitorSlot===slot||now%18000>=5500)return false;
  const nearby=[...actors.values()].filter(a=>a.updated>=now-onlineMs).map(a=>JSON.parse(a.avatar));
  const options=[...rideDefinitions.values()].filter(r=>!r.id.startsWith("beach-")&&
    nearby.some(p=>Math.hypot(p.x-r.point.x,p.y-r.point.y)<135));
  if(!options.length)return false;
  state.visitorSlot=slot;
  const filling=options.find(def=>state.rides.some(r=>r.kind===def.id&&r.waitingForRiders));
  const def=filling??options[slot%options.length],dock=wheelDock(now);
  let ride=state.rides.find(r=>r.kind===def.id);
  if(def.id==="wheel"?!dock.open:ride&&now>=ride.starts)return true;
  const seats=def.id==="wheel"?[dock.cabin*2+1]:Array.from({length:def.capacity},(_,i)=>def.capacity-1-i)
    .filter(seat=>!ride?.riders.some(r=>r.seat===seat)).slice(0,2);
  for(const [index,seat] of seats.entries()){
    if(ride?.riders.some(p=>p.seat===seat))continue;
    if(!ride){ride=newRide(def.id,now);state.rides.push(ride);}
    if(def.id!=="wheel"&&!ride.riders.some(p=>p.npc)){
      ride.starts=now+boardingDelay;ride.ends=ride.starts+def.duration*1000;
      if(ride.cars)ride.tick=ride.starts;
    }
    ride.riders.push({id:"park-rider-"+slot+"-"+index,npc:true,nickname:["나리","윤호","하늘","도윤"][(slot+index)%4],
      seat,raised:def.id==="coaster"||def.id==="viking",...(def.id==="wheel"?{leaves:wheelExitAt(seat,now+wheelLap/2)}:{})});
  }
  return true;
}
function perform(state,id,actor,command,now){
  const {action,kind,ticket}=command;
  let ride=state.rides.find(entry=>entry.kind===kind);
  const rider=ride?.riders.find(person=>person.id===id);
  if(action==="drive"){
    if(!rider||rider.ticket!==ticket)return "ended";
    const car=ride.cars[rider.seat];
    if(command.seq>(rider.seq??0)){
      rider.seq=command.seq;
      Object.assign(car,{throttle:command.throttle,steer:command.steer,until:now+1900});
    }
    return "ok";
  }
  const receipt=state.receipts.find(receipt=>receipt.id===command.id&&receipt.player===id);
  if(receipt)return receipt.result;
  let result="ok";
  if(action==="hands"){
    if(!rider||rider.ticket!==ticket)result="ended";else rider.raised=command.raised;
  }else if(action==="spin"){
    if(!rider||rider.ticket!==ticket||now<ride.starts)result="unavailable";
    else{
      rider.raised=false;
      const cup=rider.seat>>1;
      ride.cupMotion??=Array(6).fill(null);
      ride.cupMotion[cup]=turnCup(ride.cupMotion[cup],now,command.delta??.75);
    }
  }else if(action==="leave"){
    if(rider?.ticket===ticket&&kind.startsWith("beach-")&&now>=ride.starts&&now<ride.starts+1000*slideArrivalTime(kind,rider.seat))result="moving";
    else if(rider?.ticket===ticket&&kind==="wheel"&&wheelExitAt(rider.seat,now)>now)result="moving";
    else if(rider?.ticket===ticket){
      ride.riders=ride.riders.filter(person=>person!==rider);
      if(!ride.riders.length)state.rides=state.rides.filter(entry=>entry!==ride);
    }
  }else if(!atGate(actor,kind,now))result="far";
  else if(rider||state.rides.some(entry=>entry.riders.some(person=>person.id===id)))result="already";
  else if(kind==="wheel"&&(!wheelDock(now).open||command.pass!==undefined&&command.pass!==wheelDock(now).pass||
    command.seat!==undefined&&(command.seat>>1)!==wheelDock(now).cabin))result="moving";
  else if(kind!=="wheel"&&ride&&now>=ride.starts)result="moving";
  else if(command.seat!==undefined&&ride?.riders.some(person=>person.seat===command.seat))result="seat_taken";
  else if(kind==="wheel"&&ride?.riders.filter(p=>(p.seat>>1)===wheelDock(now).cabin).length===2)result="full";
  else if(ride?.riders.length>=rideCapacity[kind])result="full";
  else{
    if(!ride){ride=newRide(kind,now);state.rides.push(ride);}
    let seat=command.seat;
    if(seat===undefined){
      const occupied=new Set(ride.riders.map(person=>person.seat));
      seat=kind==="wheel"?wheelDock(now).cabin*2:0;while(occupied.has(seat))seat++;
    }
    ride.riders.push({id,nickname:actor.nickname||"동행",seat,ticket:command.id});
    if(ride.cars)Object.assign(ride.cars[seat],{throttle:0,steer:0,until:0});
  }
  state.receipts=state.receipts.filter(entry=>now-entry.at<120000).slice(-255);
  state.receipts.push({player:id,id:command.id,result,at:now});
  return result;
}
export async function roomAmusement(db,{room,id,key,command,row,rows}){
  for(let attempt=0;attempt<6;attempt++){
    const now=Date.now(),state=row?JSON.parse(row.state):{rides:[],receipts:[]};
    const actors=new Map(rows.map(actor=>[actor.id,actor]));
    const changed=settle(state,actors,now);
    const result=command?perform(state,id,actors.get(id),command,now):undefined;
    const visitors=admitVisitors(state,actors,now);
    if(command||visitors)for(const ride of state.rides)updateDispatch(ride,now);
    const reply={amusementRides:state.rides,amusementResult:result};
    if(!command&&!changed&&!visitors)return reply;
    const auth="EXISTS(SELECT 1 FROM walkers WHERE room=? AND id=? AND player_key=? AND updated>=?)";
    const data=JSON.stringify(state),args=[room,id,key,now-onlineMs];
    const save=row?db.prepare(`UPDATE room_amusement SET revision=revision+1,updated=?,state=?
      WHERE room=? AND revision=? AND ${auth} RETURNING revision`).bind(now,data,room,row.revision,...args):
      db.prepare(`INSERT INTO room_amusement(room,revision,updated,state) SELECT ?,1,?,? WHERE ${auth}
        ON CONFLICT(room) DO NOTHING RETURNING revision`).bind(room,now,data,...args);
    if((await save.all()).results.length)return reply;
    const [latest,walkers]=await db.batch([selectAmusement(db,room),db.prepare(
      "SELECT id,nickname,avatar,updated FROM walkers WHERE room=? AND updated>=?").bind(room,now-onlineMs)]);
    row=latest.results[0];rows=walkers.results;
  }
  return {amusementResult:"busy"};
}
