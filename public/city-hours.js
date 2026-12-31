// Korea local time based on the room clock. Camera weather overrides are
// cosmetic and must not change traffic or NPC rosters for other players.
export function cityHours(ms){
 const local=ms+32400000,day=Math.floor(local/86400000),hour=local/3600000%24;
 const weekend=(day+4)%7===0||(day+4)%7===6;
 const rush=!weekend&&(hour>=7&&hour<9.5||hour>=17&&hour<19.5);
 const dawn=hour>=4&&hour<7,late=hour>=22||hour<4;
 return {day,hour,weekend,rush,dawn,late,market:weekend&&hour>=11&&hour<21,
   dining:hour>=11.5&&hour<14||hour>=17.5&&hour<22,
   fleet:rush?26:dawn?15:late?18:23};
}
export function streetJob(seed,h){
 if(h.dawn&&seed%6===1)return 2;
 if(!h.dawn&&!h.late&&seed%(h.dining?6:14)===3)return 1;
 return 0;
}
// Surveyed junctions can be split over several tiny links. Cache only the
// geometric decision, never the timing or the vehicle-specific latch.
const turns=new WeakMap();
function turnAhead(edge){
 if(turns.has(edge))return turns.get(edge);
 let e=edge,d=0,result=null;
 for(let i=0;e.next&&i<16&&d<42;i++){
   const b=e.next,cross=edge.ux*b.uz-edge.uz*b.ux;
   const branching=e.junction||e.turn||edge.turn||b.road!==e.road;
   if((branching&&Math.abs(cross)>.32)||Math.abs(cross)>.74){
     result={code:cross>0?2:1,metres:d,into:b};break;
   }
   if(b===edge)break;
   d+=b.len;e=b;
 }
 turns.set(edge,result);
 return result;
}
export function turnLamp(v,time){
 const car=v.car;
 if(v.rolling||car.rollAt!=null&&time-car.rollAt<4900||car.impactUntil>time||
    v.visit?.arrival!=null&&!v.visit.leaving||time<v.reverseUntil)return 3;
 if(v.visit)return v.visit.leaving?1:2;
 if(v.pass)return v.pass.remaining>0?v.pass.offset>0?1:2:v.pass.offset>0?2:1;
 // Finish the current corner before switching to the next instruction.
 if(v.signalTurn?.into===v.edge&&v.at<Math.max(3.1,v.speed*.53)){
   v.lampUntil=time+410;
   return v.signalTurn.code;
 }
 const left=v.edge.len-v.at;
 if(left<=42){
   const q=turnAhead(v.edge);
   if(q&&(left+q.metres<=Math.min(42,Math.max(19,v.speed*2.65))||q.into===v.signalTurn?.into)){
     v.signalTurn=q;v.lampUntil=time+920;
     return q.code;
   }
 }
 if(v.signalTurn&&time<v.lampUntil)return v.signalTurn.code;
 v.signalTurn=null;
 return 0;
}
// The driver warns once on finding a blocked lane, not while queued at a light.
let nextHorn=0;
export function warnTraffic(time,cars,eye,sound){
 if(time<nextHorn&&time>nextHorn-6000)return;
 for(const car of cars){
   if(!car.beep)continue;
   const d=Math.hypot(car.x-eye.x,car.z-eye.z);
   if(d<38){nextHorn=time+4200;sound(.54*(1-d/38));return;}
 }
}
