import {buddyKind} from "./social-events.js";

const rad=Math.PI/180;
const wrap=angle=>((angle%360)+360)%360;
function ease(t){
  t=Math.max(0,Math.min(1,t));
  return t*t*(3-2*t);
}

// Only edit this frame's display poses. No corrections to players' saved
// coordinates, and an identical contact point on both participants' screens.
export function poseBuddies(first,second,event,clock){
  const kind=buddyKind(event.id),age=clock-event.startedAt,left=event.endsAt-clock;
  if(!kind||age<0||left<=0)return;
  const dx=second.x-first.x,dy=second.y-first.y,distance=Math.hypot(dx,dy);
  if(distance>1.85)return;
  const direction=distance>.001?Math.atan2(dx,-dy)/rad:0;
  const weight=ease(Math.min(age/490,left/490));
  const gap=kind==="five"?.654:kind==="duet"?.91:kind==="hug"?.412:.48;
  const travel=(distance-gap)*weight*.5;
  for(const [person,sign] of [[first,1],[second,-1]]){
    const face=kind==="five"||kind==="hug"?direction+(sign<0?180:0):direction-90;
    person.heading=wrap(person.heading+(wrap(face-person.heading+180)-180)*weight);
    person.x+=Math.sin(direction*rad)*travel*sign;
    person.y-=Math.cos(direction*rad)*travel*sign;
    person.stepping=person.running=false;
    person.buddy={kind,side:-sign,age,weight};
    person.gesture=kind==="duet"?{kind:"dance",at:event.startedAt}:null;
  }
}

// Rotate only toward people within a forward cone. Scan the roster once for
// the local walker; everyone else just checks the distance to the local walker.
export function eyeContact(actor,me,nearby){
  if(actor.stepping||actor.bus||actor.sport||actor.kiss||actor.buddy||actor.carrying||actor.onBack||actor.greetingLook)return 0;
  let best=Infinity,turn=0;
  for(let i=0;i<(actor===me?nearby.length:1);i++){
    const other=actor===me?nearby[i]:me;
    if(!other||other===actor||other.bus||other.sport||other.up!==actor.up&&Boolean(other.up)!==Boolean(actor.up))continue;
    const dx=other.x-actor.x,dy=other.y-actor.y,d2=dx*dx+dy*dy;
    if(d2<.12||d2>9)continue;
    const yaw=(wrap(Math.atan2(dx,-dy)/rad-actor.heading+180)-180)*rad;
    if(Math.abs(yaw)>1.34)continue;
    const score=d2+.7*Math.abs(yaw)+(other.stepping?2:0);
    if(score>=best)continue;
    best=score;turn=-Math.max(-.55,Math.min(.55,yaw*.76))*ease((9-d2)/4)*ease((1.34-Math.abs(yaw))/.30);
  }
  return turn;
}

export function stereoPosition(source,listener,pan){
  const dx=source.x-listener.x,dy=source.y-listener.y;
  return .87*(dx*Math.cos(pan*rad)+dy*Math.sin(pan*rad))/Math.max(1,Math.hypot(dx,dy));
}
