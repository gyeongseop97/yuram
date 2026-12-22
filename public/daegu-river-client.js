import {daeguPoint,localDaegu} from "./region-coordinates.js";
import {arc,arcDoor,summit,riverHire,hill,isRiverRide,riverFleet} from "./daegu-river.js";
import {chooseRiver} from "./daegu-river-choice.js";
import {daeguWalkable} from "./daegu-layout.js";
import {surfaceAt} from "./daegu-art-grid.js";

const rad=Math.PI/180;
const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const ground=p=>surfaceAt(p.x,p.z)+hill(p.x,p.z);
const inside=p=>p.x>=-12545&&p.x<=-11360&&p.z>=2930&&p.z<=3620&&daeguWalkable(p);
const clamp=v=>Math.max(-1,Math.min(1,v));
export function alignRiver(p,actor,live){
  const r=p.daeguRide;
  if(!isRiverRide(r))return;
  const driver=r.driver?actor(r.driver):p,a=driver?.daeguRide;
  if(a?.kind!==r.kind||a.driver||a.start!==r.start){delete p.daeguRide;return;}
  // The smoothed network pose can be several metres from the latest snapshot
  // on a slope. Sample the ground where the tyres are actually rendered.
  const steer=live?.start===r.start?live.steer:a.steer;
  p.daeguRide={...r,h:ground(localDaegu(driver)),steer};
  Object.assign(p,{x:driver.x,y:driver.y,heading:driver.heading,vx:driver.vx,vy:driver.vy,stepping:false,running:false});
}
export function createRiver(hooks,action,direction){
  const {me,people,gameTime,resetInput,focusGame,toast,wakeSync,viewYaw,look,turnView,session,economy,ready,selectRide=chooseRiver}=hooks;
  const own=()=>me.daeguRide,here=()=>localDaegu(me);
  let available=false,target=null,speed=0,turn=0,slope=0,kind=null,walking=false;
  const reset=()=>{me.vx=me.vy=0;me.running=me.blocked=false;resetInput();wakeSync();focusGame();};
  function clear(){
    if(!kind)return;
    if(own()?.kind===kind)delete me.daeguRide;
    speed=turn=slope=0;me.vx=me.vy=0;me.running=walking=false;kind=null;
  }
  function stop(){
    if(!kind)return;
    if(kind==="arc")Object.assign(me,daeguPoint(arcDoor),{heading:270}),look(270,7);
    else{
      const p=here();
      const side=own()?.seat%2?90:-90;
      for(const a of [side,-side,180,0]){
        const h=(me.heading+a)*rad,q={x:p.x+Math.sin(h)*1.65,z:p.z-Math.cos(h)*1.65};
        if(inside(q)&&Math.abs(ground(q)-ground(p))<.9){Object.assign(me,daeguPoint(q));break;}
      }
    }
    clear();reset();
  }
  function nearby(){
    if(!available||me.x>38700||me.groundSit||!ready?.())return;
    const p=here();
    if(gap(p,arcDoor)<4.5)return {kind:"arc"};
    let nearest=4.1,best;
    for(const person of people.values()){
      const r=person.avatar.daeguRide;
      if(!isRiverRide(r)||r.driver||Math.hypot(person.avatar.vx??0,person.avatar.vy??0)>1)continue;
      const d=gap(p,localDaegu(person.position));
      if(d>nearest)continue;
      const used=new Set([0]);
      for(const q of people.values()){
        const seat=q.avatar.daeguRide;
        if(seat?.driver===person.id&&seat.start===r.start)used.add(seat.seat);
      }
      let seat=1;while(used.has(seat))seat++;
      if(seat<riverFleet[r.kind].seats.length){nearest=d;best={kind:r.kind,seat,person};}
    }
    return best??(gap(p,riverHire)<6?{kind:"hire"}:null);
  }
  function rent(){
    resetInput();
    selectRide(model=>{
      if(!isRiverRide({kind:model})||kind||!available||!ready?.()||gap(here(),riverHire)>=6)return;
      // Let a group take separate vehicles without stacking them at the door.
      for(const dx of [0,-3.6,3.6,-7.2,7.2]){
        const p={x:riverHire.x+dx,z:riverHire.z-2};
        if(!inside(p))continue;
        let taken=false;
        for(const q of people.values()){
          if(isRiverRide(q.avatar.daeguRide)&&gap(localDaegu(q.position),p)<3.4){taken=true;break;}
        }
        if(!taken)return start({kind:model},p);
      }
      toast("출발 자리가 꽉 찼어요. 잠시 후 다시 빌려 주세요.");
    },focusGame);
  }
  function board(second=false){
    if(!available)return;
    if(kind==="arc"){
      if(second)return stop();
      if(gap(here(),{x:arc.x-2,z:arc.z})<3.2)void economy.buy("coffee");
      return;
    }
    if(kind)return stop();
    const t=nearby();
    if(!t||target?.kind!==t.kind||target?.person!==t.person)return;
    if(t.kind==="hire"||second&&t.person&&gap(here(),riverHire)<6)return rent();
    start(t);
  }
  function start(t,spawn){
    kind=t.kind;
    const person=t.person,a=person?.avatar.daeguRide;
    const p=kind==="arc"?summit:person?localDaegu(person.position):spawn;
    const heading=kind==="arc"?270:person?person.position.heading:254;
    const r={kind,start:a?.start??gameTime(),h:kind==="arc"?arc.grade+arc.roof:a?.h??ground(p)};
    if(isRiverRide(r))Object.assign(r,{seat:t.seat??0,pedal:false,steer:a?.steer??0,...(person?{driver:person.id}:{})});
    Object.assign(me,daeguPoint(p),{heading,daeguRide:r,gesture:null,wave:0,groundSit:false});
    look(heading,kind==="cart"?13:10);reset();
    toast(kind==="arc"?"강 쪽은 전망대, 뒤쪽은 카페예요.":kind==="tandem"?"앞으로 밀어 함께 페달을 밟아 보세요.":
      person?"동승했어요. 운전은 친구에게 맡기세요.":"잠시 멈추면 친구도 옆에서 탈 수 있어요.");
  }
  const main=action("river",()=>board()),extra=action("river-extra",()=>board(true));
  function update(free){
    if(kind&&own()?.kind!==kind)clear();
    available=free;
    target=!kind&&nearby();
    let label=null,alt=null;
    if(free){
      if(kind==="arc"){
        if(gap(here(),{x:arc.x-2,z:arc.z})<3.2)label="커피 주문";
        alt="지상으로";
      }else if(kind)label="내리기";
      else if(target?.kind==="arc")label="옥상 전망대";
      else if(target?.kind==="hire")label="탈것 대여";
      else if(target?.person){
        label="동승하기";
        if(gap(here(),riverHire)<6)alt="탈것 대여";
      }
    }
    main(label);extra(alt);
  }
  function tick(time,dt,keys,thumb,pad){
    const r=own();
    if(!kind||r?.kind!==kind){clear();return false;}
    const p=here();
    dt=Math.max(0,Math.min(.16,dt));
    if(kind==="arc"){
      const d=direction(keys,thumb,viewYaw()),v=3+2*hooks.runBlend();
      const fits=(x,z)=>((x-arc.x)/10)**2+((z-arc.z)/19)**2<1&&
        (Math.abs(z-arc.z)>7.1||x<arc.x-1.5||x>arc.x+8)&&
        (Math.abs(x-arc.x-3)>2||Math.abs(z-arc.z)>14);
      me.vx=fits(p.x+d.x*v*dt,p.z)?d.x*v:0;
      me.vy=fits(p.x+me.vx*dt,p.z+d.y*v*dt)?d.y*v:0;
      me.x+=me.vx*dt;me.y+=me.vy*dt;
      walking=Math.hypot(me.vx,me.vy)>.05;
      if(walking)me.heading=(Math.atan2(me.vx,-me.vy)/rad+360)%360;
      return true;
    }
    const key=(k,a)=>Number(keys.has(k)||keys.has(a));
    const power=clamp(key("w","ArrowUp")-key("s","ArrowDown")+(pad?.split?pad.power:-thumb[1]));
    r.pedal=kind==="tandem"&&power>.08;
    if(r.driver){
      const leader=people.get(r.driver),v=leader?.avatar.daeguRide;
      if(v?.kind!==kind||v.driver||v.start!==r.start){stop();return false;}
      for(const q of people.values()){
        const ticket=q.avatar.daeguRide;
        if(ticket?.driver===r.driver&&ticket.start===r.start&&ticket.seat===r.seat&&q.id<session().id){
          toast("이미 다른 사람이 앉았어요.");stop();return false;
        }
      }
      const {x,y,heading}=leader.position;
      turnView((heading-me.heading+540)%360-180);
      Object.assign(me,{x,y,heading,vx:leader.avatar.vx??0,vy:leader.avatar.vy??0});
      r.h=ground(localDaegu(me));r.steer=leader.drawnRiver?.start===r.start?leader.drawnRiver.steer:v.steer;
      return true;
    }
    let assist=0;
    if(kind==="tandem")for(const q of people.values()){
      const a=q.avatar.daeguRide;
      if(a?.kind===kind&&a.start===r.start&&a.driver===session().id&&a.pedal){assist=3;break;}
    }
    if(!dt)return true;
    const steering=clamp(key("d","ArrowRight")-key("a","ArrowLeft")+(pad?.split?pad.turn:thumb[0]));
    const spec=riverFleet[kind],limit=spec.kph/3.6;
    const demand=pad?.brake?0:power<0?power*2.7:kind==="tandem"?power*(limit-3)+assist:power*limit;
    const steps=Math.ceil(dt*60),step=dt/steps;
    let delta=0;
    for(let i=0;i<steps;i++){
      turn+=(steering-turn)*-Math.expm1(-step*(steering*turn<=0?21:15));
      const goal=demand*(1-.16*turn*turn);
      const braking=pad?.brake||speed*goal<0;
      const rate=braking?13:Math.abs(goal)>Math.abs(speed)?spec.accel:3+Math.abs(speed)*.28;
      const uphill=Math.max(-.42,Math.min(.42,slope*Math.sign(speed)));
      const accel=Math.max(1.4,rate-9*uphill*Math.sign((goal-speed)*speed));
      speed+=clamp((goal-speed)/(accel*step))*accel*step;
      if(Math.abs(speed)<.001){speed=0;continue;}
      const yaw=turn*spec.turn*step*clamp(speed/3.5);
      const h=(me.heading+delta+yaw*.5)*rad,d=speed*step;
      const q={x:p.x+Math.sin(h)*d,z:p.z-Math.cos(h)*d};
      // Sweep the leading axle in short steps. A head-on stop must still
      // permit backing away from a shoreline or a vertical retaining wall.
      const u=Math.sin(h)*Math.sign(d),v=-Math.cos(h)*Math.sign(d);
      const width=spec.halfWidth;
      const x=q.x+u,z=q.z+v;
      const y=ground(q);
      if(!inside(q)||!inside({x:x-v*width,z:z+u*width})||!inside({x:x+v*width,z:z-u*width})||
        Math.abs(y-r.h)>.18+Math.abs(d)*.55||Math.abs(ground({x,z})-y)>.75){
        speed=slope=0;break;
      }
      delta+=yaw;
      slope=(y-r.h)/d;
      p.x=q.x;p.z=q.z;r.h=y;
    }
    r.steer=turn;
    me.heading=(me.heading+delta+360)%360;turnView(delta);
    Object.assign(me,daeguPoint(p),{vx:Math.sin(me.heading*rad)*speed,vy:-Math.cos(me.heading*rad)*speed});
    return true;
  }
  return {active:()=>!!kind,motorized:()=>isRiverRide(own())&&kind!=="tandem",walking:()=>walking,cancel:clear,tick,update,
    title:()=>kind==="arc"?"디아크 · 옥상 전망대":kind?riverFleet[kind].name+" · "+Math.round(Math.hypot(me.vx,me.vy)*3.6)+" km/h":null};
}
