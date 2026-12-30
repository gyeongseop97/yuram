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
export function turnLamp(v,time){
 if(v.rollAt!=null&&time-v.rollAt<4900||v.car.impactUntil>time||v.visit?.arrival&&!v.visit.leaving)return 3;
 if(v.visit)return v.visit.leaving?1:2;
 if(v.pass)return v.pass.remaining>0?v.pass.offset>0?1:2:v.pass.offset>0?2:1;
 const e=v.edge,b=e.next;
 if(!b||e.len-v.at>Math.max(12,v.speed*2.2))return 0;
 const cross=e.ux*b.uz-e.uz*b.ux;
 return Math.abs(cross)>.31?cross>0?2:1:0;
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