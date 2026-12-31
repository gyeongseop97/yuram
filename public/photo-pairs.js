import {HAND_SPACING} from "./social-events.js";

// Staging is local to the shutter. Never move a network avatar or break an
// ongoing action. Deterministic pair order even when each peer is first locally.
export function poseForPhoto(roster,photo,shot,clock){
  const time=clock-shot.shootAt;
  if(Math.abs(time)>=1350)return;
  const pairs=photo.pose==="hands"||photo.pose==="shoulder";
  const candidates=[];
  for(const [i,p] of roster.entries()){
    if(p.stepping||p.daeguRide||p.bus||p.bikeRide||p.bike||p.seat!=null||p.groundSit||p.sport||p.coast||
       p.item||p.secondItem||p.gesture||p.buddy||p.hand||p.onBack||p.carrying||p.kiss||p.umbrella||
       Math.hypot(p.x-photo.x,p.y-photo.y)>24)continue;
    const kind=["peace","heart","cheer","wave"][(p.id?.charCodeAt(0)??i)%4];
    roster[i]={...p,shutter:true,heading:Math.atan2(photo.x-p.x,p.y-photo.y)*180/Math.PI,
      gesture:{kind,at:shot.shootAt-910}};
    if(pairs)candidates.push(roster[i]);
  }
  if(candidates.length<2)return;
  candidates.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const fraction=Math.min(1,(1350-Math.abs(time))/550),weight=fraction*fraction*(3-2*fraction);
  const used=new Set();
  for(const a of candidates){
    if(used.has(a))continue;
    let b=null,d=1.65;
    for(const p of candidates){
      if(p===a||used.has(p))continue;
      const gap=Math.hypot(p.x-a.x,p.y-a.y);
      if(gap<d){b=p;d=gap;}
    }
    if(!b)continue;
    used.add(a);used.add(b);
    const x=(a.x+b.x)*.5,y=(a.y+b.y)*.5;
    const yaw=Math.atan2(photo.x-x,y-photo.y),dx=Math.cos(yaw),dy=Math.sin(yaw);
    const sign=(a.x-b.x)*dx+(a.y-b.y)*dy>0?1:-1;
    const gap=photo.pose==="hands"?HAND_SPACING:.48;
    for(const [p,side] of [[a,sign],[b,-sign]]){
      p.x+=(x+side*dx*gap*.5-p.x)*weight;
      p.y+=(y+side*dy*gap*.5-p.y)*weight;
      p.heading=yaw*180/Math.PI;p.gesture=null;
      if(photo.pose==="hands")p.hand=side;
      else p.buddy={kind:"shoulder",side,weight,age:1350+time};
    }
  }
}
