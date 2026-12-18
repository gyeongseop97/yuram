import {daeguPoint,localDaegu} from "./region-coordinates.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {tennis} from "./daegu-duryu.js";
import {getGameSound} from "./sound.js";

const gravity=9.81, radius=.084, retention=.72, friction=.75, deg=180/Math.PI;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const shift=(a,b,max)=>a+clamp(b-a,-max,max);
const norm=a=>(a%360+360)%360;
export const tennisCourts=tennis.map(([x,z,yaw],court)=>({
  x,z,court,yaw,c:Math.cos(yaw),s:Math.sin(yaw),h:surfaceAt(x,z)
}));
export function tennisNear(me,people){
  const p=localDaegu(me);
  if(Math.abs(p.x+2880)>74||Math.abs(p.z-2094)>68)return null;
  let best=null,gap=Infinity;
  for(const q of tennisCourts){
    const dx=p.x-q.x,dz=p.z-q.z,x=dx*q.c-dz*q.s,z=dx*q.s+dz*q.c;
    // The two rows of courts share the central access path.
    if(Math.abs(x)>9.95||Math.abs(z)>22.85||dx*dx+dz*dz>=gap)continue;
    best={...q,side:z<0?-1:1};gap=dx*dx+dz*dz;
  }
  if(best&&people)for(const peer of people.values()){
    const other=peer.avatar?.daeguRide;
    if(other?.kind==="tennis"&&other.court===best.court)return null;
  }
  return best;
}
export function courtPoint(q,side,x,z){
  return daeguPoint({x:q.x+side*(q.c*x+q.s*z),z:q.z+side*(q.c*z-q.s*x)});
}
export const courtFacing=(q,side)=>norm(-q.yaw*deg+(side===1?0:180));

// A shot has one playable rebound. Resolve in seconds, in the court's own
// coordinate frame (+z is always towards the human player's baseline).
export function flight(s){
  const impact=Math.sqrt(s.vy*s.vy+2*gravity*(s.y-radius));
  const first=(s.vy+impact)/gravity,up=impact*retention;
  return {first,up,second:first+2*up/gravity,x:s.x+s.vx*first,z:s.z+s.vz*first};
}
export function sampleShot(s,clock,f=flight(s)){
  const elapsed=(clock-s.at)/1000;
  if(elapsed<0&&s.serve){
    const t=clamp(1+elapsed/.48,0,1);
    return {x:s.x-.48*(1-t),y:s.y+(.87-s.y)*(1-t)+2.4*t*(1-t),z:s.z+.10*(1-t),bounce:0};
  }
  const t=clamp(elapsed,0,f.second),after=Math.max(0,t-f.first);
  const span=t-(1-friction)*after;
  const y=after?radius+after*(f.up-gravity*after/2):s.y+t*(s.vy-gravity*t/2);
  return {x:s.x+s.vx*span,y:Math.max(radius,y),z:s.z+s.vz*span,bounce:elapsed>=f.second?2:t>=f.first?1:0};
}
export function tennisShot(at,p,x,z,seconds,serve=false){
  return {at,x:p.x,y:p.y,z:p.z,serve,vx:(x-p.x)/seconds,
    vy:(radius-p.y)/seconds+gravity*seconds/2,vz:(z-p.z)/seconds};
}

// Use the existing master, so volume, mute and losing focus work just like
// the other activities. A damped string pop, a softer court bounce and air.
function contactSound(kind,distant=false){
  if(typeof window==="undefined")return;
  const master=getGameSound().output;
  if(!master)return;
  const ctx=master.context,t=ctx.currentTime,air=kind==="air",bounce=kind==="bounce";
  const volume=(distant?.48:1)*(air?.05:bounce?.1:.18),duration=air?.15:bounce?.082:.108;
  const gain=ctx.createGain();
  gain.gain.setValueAtTime(.0001,t);
  gain.gain.exponentialRampToValueAtTime(volume,t+(air?.067:.003));
  gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
  gain.connect(master);
  const source=air?ctx.createBufferSource():ctx.createOscillator();
  if(air){
    const buffer=ctx.createBuffer(1,Math.floor(ctx.sampleRate*duration),ctx.sampleRate);
    const data=buffer.getChannelData(0);
    for(let i=1;i<data.length;i++)data[i]=data[i-1]*.8+(Math.random()-.5)*.34;
    source.buffer=buffer;
  }else{
    source.type="triangle";
    source.frequency.setValueAtTime(bounce?265:628,t);
    source.frequency.exponentialRampToValueAtTime(bounce?96:182,t+.048);
  }
  source.connect(gain);source.onended=()=>{source.disconnect();gain.disconnect();};
  source.start(t);source.stop(t+duration);
}

export function createTennis({me,court,gameTime,look,viewYaw,toast,wakeSync}){
  const heading=courtFacing(court,court.side);
  const r=me.daeguRide={kind:"tennis",start:gameTime(),h:court.h,court:court.court,side:court.side,
    mine:0,theirs:0,botX:0,botZ:-10.72,botSwing:0,swing:0,swingSide:1,botSide:1,shot:null};
  let x=-.68,z=12.16,vx=0,vz=0,sideInput=0,aheadInput=0,moving=false;
  let last=r.start,aim=null,shotPlan=null,hits=0,pointUntil=0,verdict="",cooldown=0;
  const won=()=>Math.max(r.mine,r.theirs)>=5;
  const sound=(kind,at,far=false)=>{if(last-at<220)contactSound(kind,far);};
  function position(){
    const p=courtPoint(court,r.side,x,z);
    me.x=p.x;me.y=p.y;me.heading=heading;
    me.vx=r.side*(court.c*vx+court.s*vz);me.vy=r.side*(court.c*vz-court.s*vx);
    me.running=Math.hypot(vx,vz)>3.8;
  }
  function reset(){
    x=(r.mine+r.theirs)%2?.68:-.68;z=12.16;vx=vz=0;moving=false;
    r.botX=0;r.botZ=-10.72;r.swing=r.botSwing=0;
    hits=0;pointUntil=0;cooldown=0;verdict="";
    position();look(heading,5);
  }
  function point(mine,reason,at){
    if(mine)r.mine++;else r.theirs++;
    verdict=won()?(mine?"승리!":"경기 종료"):mine?"득점!":"실점";
    r.shot=null;shotPlan=aim=null;pointUntil=at+1350;
    vx=vz=0;moving=false;
    toast(verdict+" · "+reason+"  "+r.mine+" 대 "+r.theirs);
    wakeSync();
  }
  function send(s){
    r.shot=s;aim=null;
    const f=flight(s),netTime=-s.z/s.vz;
    const netHeight=s.y+netTime*(s.vy-gravity*netTime/2);
    const crossX=s.x+s.vx*netTime;
    const blocked=netTime>=0&&netTime<f.first&&Math.abs(crossX)<6.23&&netHeight<.98+radius;
    const out=Math.abs(f.x)>4.12+radius||Math.abs(f.z)>(s.serve?6.4:11.89)+radius||f.z*s.vz<0;
    const receive=sampleShot(s,s.at+1000*(f.first+.235),f);
    shotPlan={...f,blocked,netTime,out,bounced:false,struck:false,
      botX:clamp(receive.x-Math.sign(receive.x)*.54,-6.4,6.4),
      botZ:clamp(receive.z-.6,-13,-3.8)};
    wakeSync();
  }
  function serve(now){
    // Toss, overhead contact, then a diagonal serve into the opposite box.
    r.swing=now+480;r.swingSide=1;
    const dir=x<0?1:-1;
    send(tennisShot(r.swing,{x:x+.21,z:11.87,y:1.46},
      dir*clamp(1.82+dir*sideInput*1.6,.24,3.74),-5.85,1.10,true));
  }
  function canHit(p,extra=0){
    return p.z>0&&p.y<=1.58&&p.y>=.17&&z-p.z<1.61+extra&&p.z-z<.49+extra&&Math.abs(p.x-x)<1.39;
  }
  function playerHit(p,t){
    hits++;
    r.swing=t;r.swingSide=p.x<x?-1:1;
    const rushed=Math.max(0,Math.abs(x-p.x)-.98,Math.abs(z-p.z-.56)-.78);
    const auto=Math.abs(r.botX)>.38?-Math.sign(r.botX):(hits%2===1?-1:1);
    const targetX=(Math.abs(aim.side)>.14?aim.side*3.79:auto*(2.5+.37*Math.sin(hits)))*
      (1+rushed*.31);
    const targetZ=-8.2-aim.ahead*2.09;
    const seconds=clamp((p.z-targetZ)/15.6-rushed*.25,.84,1.47);
    send(tennisShot(t,p,targetX,targetZ,seconds));
  }
  function opponentHit(p,t){
    r.botSwing=t;r.botSide=p.x>r.botX?-1:1;
    const dir=(r.mine+r.theirs+hits)%2?-1:1;
    const width=hits===0?.37:Math.min(3.45,1.19+hits*.57);
    const targetZ=hits===0?8.42:7.94+Math.cos(hits*2.68)*.84;
    send(tennisShot(t,p,dir*width,targetZ,clamp(1.45-.046*hits,1.15,1.45)));
  }
  function advance(t,dt){
    const s=r.shot,f=shotPlan;
    if(!s)return;
    const age=(t-s.at)/1000;
    if(age<0)return;
    const outgoing=s.vz<0;
    if(!f.struck){sound("hit",t,!outgoing);f.struck=true;}
    if(f.blocked&&age>=f.netTime){point(!outgoing,"네트",t);return;}
    if(!f.bounced&&age>=f.first){
      f.bounced=true;sound("bounce",t,outgoing);
      if(f.out){point(!outgoing,"아웃",t);return;}
    }
    const p=sampleShot(s,t,f);
    if(p.bounce===2||Math.abs(p.z)>17.95||Math.abs(p.x)>9.4){
      point(outgoing,p.bounce===2?"두 번 바운드":"리턴 실패",t);return;
    }
    // The opponent reads the trajectory after a short reaction time, then
    // runs to the rebound instead of following the ball through the air.
    if(age>.19){
      const tx=outgoing?f.botX:0,tz=outgoing?f.botZ:-10.4;
      const dx=tx-r.botX,dz=tz-r.botZ;
      const speed=outgoing?(s.serve?4.85:Math.max(2.22,3.53-Math.max(0,hits-2)*.24)):1.05;
      const fraction=Math.min(1,speed*dt/Math.max(.001,Math.hypot(dx,dz)));
      r.botX+=dx*fraction;r.botZ+=dz*fraction;
    }
    if(outgoing){
      if(p.bounce===1&&p.z-r.botZ<.82&&r.botZ-p.z<.35&&Math.abs(p.x-r.botX)<1.02&&p.y>.27&&p.y<1.64)
        opponentHit(p,t);
    }else if(aim&&t>=aim.at&&t<=aim.until&&canHit(p))playerHit(p,t);
  }
  function swing(){
    const t=gameTime();
    if(!won()&&(t<cooldown||t<pointUntil))return;
    if(won()){r.mine=r.theirs=0;reset();wakeSync();return;}
    if(!r.shot){
      if(pointUntil)reset();
      serve(t);return;
    }
    if(t<r.shot.at+170)return;
    cooldown=t+285;
    if(r.shot.vz>0){
      const p=sampleShot(r.shot,t,shotPlan);
      aim={at:t,until:t+295,side:sideInput,ahead:aheadInput};
      if(canHit(p)&&p.bounce<2&&!shotPlan.blocked){
        playerHit(p,t);sound("hit",t);shotPlan.struck=true;return;
      }
      r.swingSide=p.x<x?-1:1;
    }
    r.swing=t+92;sound("air",t);wakeSync();
  }
  function tick(time,dt,keys,thumb){
    const key=(a,b)=>Number(keys.has(a)||keys.has(b));
    const lateral=thumb[0]+key("d","ArrowRight")-key("a","ArrowLeft");
    const forward=-thumb[1]+key("w","ArrowUp")-key("s","ArrowDown");
    const pan=((viewYaw?.()??heading)-heading)/deg,mag=Math.max(1,Math.hypot(lateral,forward));
    sideInput=(lateral*Math.cos(pan)+forward*Math.sin(pan))/mag;
    aheadInput=(forward*Math.cos(pan)-lateral*Math.sin(pan))/mag;
    const elapsed=clamp((time-last)/1000,0,4),seconds=clamp(Math.max(dt,elapsed),0,.17);
    last=time;
    if(pointUntil&&time>=pointUntil&&!won())reset();
    if(!pointUntil&&(!r.shot||time>=r.shot.at)){
      const moveX=sideInput*(r.shot?5.92:3.1),moveZ=r.shot?-aheadInput*5.24:0;
      vx=shift(vx,moveX,seconds*36);vz=shift(vz,moveZ,seconds*36);
      const oldX=x,oldZ=z;
      x=clamp(x+vx*seconds,r.shot?-6.22:-3.8,r.shot?6.22:3.8);
      z=clamp(z+vz*seconds,1.66,14.65);
      if(x===oldX)vx=0;
      if(z===oldZ)vz=0;
      moving=Math.hypot(x-oldX,z-oldZ)>.0001;
    }else{moving=false;vx=vz=0;}
    // Sample short contact windows even on low-refresh phones and after
    // tab suspension. A stale shot never awards more than one point.
    const steps=Math.max(1,Math.ceil(elapsed*100));
    for(let i=1;i<=steps&&r.shot;i++)advance(time-(steps-i)*elapsed*1000/steps,elapsed/steps);
    position();
  }
  reset();
  me.groundSit=false;me.gesture=null;me.blocked=false;
  toast("5점 먼저! 좌우로 움직여 방향을 잡고 공이 가까울 때 스윙하세요.");
  return {
    tick,swing,walking:()=>moving,
    action:()=>won()?"다시 하기":pointUntil?null:r.shot?"스윙":"서브",
    title:()=>"테니스 "+r.mine+" : "+r.theirs+" · "+(verdict||(!r.shot?"서브":r.shot.vz<0?"랠리 "+(hits+1):
      canHit(sampleShot(r.shot,last,shotPlan),2.36)?"지금 스윙!":"리턴 준비")),
    stop(){me.running=false;me.vx=me.vy=0;moving=false;}
  };
}
