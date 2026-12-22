import {daeguPoint,localDaegu} from "./region-coordinates.js";
import {arc,arcDoor,summit,riverHire,hill} from "./daegu-river.js";
import {daeguWalkable} from "./daegu-layout.js";
import {surfaceAt} from "./daegu-art-grid.js";

const rad=Math.PI/180;
const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const isRide=r=>r?.kind==="cart"||r?.kind==="tandem";
const ground=p=>surfaceAt(p.x,p.z)+hill(p.x,p.z);
const cap=kind=>kind==="cart"?4:2;
const inside=p=>p.x>=-12370&&p.x<=-11360&&p.z>=2930&&p.z<=3620&&daeguWalkable(p);
export function alignRiver(p,actor){
  const r=p.daeguRide;
  if(!isRide(r)||!r.driver)return;
  const driver=actor(r.driver),a=driver?.daeguRide;
  if(a?.kind!==r.kind||a.driver||a.start!==r.start)return;
  p.daeguRide={...r,h:a.h};
  Object.assign(p,{x:driver.x,y:driver.y,heading:driver.heading,vx:driver.vx,vy:driver.vy,stepping:false,running:false});
}
export function createRiver(hooks,action,direction){
  const {me,people,gameTime,resetInput,focusGame,toast,wakeSync,viewYaw,look,turnView,session,economy,ready}=hooks;
  const own=()=>me.daeguRide,here=()=>localDaegu(me);
  let available=false,target=null,speed=0,turn=0,kind=null,walking=false;
  const reset=()=>{me.vx=me.vy=0;me.running=me.blocked=false;resetInput();wakeSync();focusGame();};
  function clear(){
    if(!kind)return;
    if(own()?.kind===kind)delete me.daeguRide;
    speed=turn=0;me.vx=me.vy=0;me.running=walking=false;kind=null;
  }
  function stop(){
    if(!kind)return;
    if(kind==="arc")Object.assign(me,daeguPoint(arcDoor),{heading:270}),look(270,7);
    else{
      const p=here();
      for(const a of [90,-90,180,0]){
        const h=(me.heading+a)*rad,q={x:p.x+Math.sin(h)*1.65,z:p.z-Math.cos(h)*1.65};
        if(inside(q)){Object.assign(me,daeguPoint(q));break;}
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
      if(!isRide(r)||r.driver||Math.hypot(person.avatar.vx??0,person.avatar.vy??0)>1)continue;
      const d=gap(p,localDaegu(person.position));
      if(d>nearest)continue;
      const used=new Set([0]);
      for(const q of people.values()){
        const seat=q.avatar.daeguRide;
        if(seat?.driver===person.id&&seat.start===r.start)used.add(seat.seat);
      }
      let seat=1;while(used.has(seat))seat++;
      if(seat<cap(r.kind)){nearest=d;best={kind:r.kind,seat,person};}
    }
    return best??(gap(p,riverHire)<6?{kind:"hire"}:null);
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
    kind=t.kind==="hire"?(second?"tandem":"cart"):t.kind;
    const person=t.person,a=person?.avatar.daeguRide;
    const p=kind==="arc"?summit:person?localDaegu(person.position):{x:riverHire.x,z:riverHire.z-2};
    const heading=kind==="arc"?270:person?person.position.heading:254;
    const r={kind,start:a?.start??gameTime(),h:kind==="arc"?arc.grade+arc.roof:a?.h??ground(p)};
    if(isRide(r))Object.assign(r,{seat:t.seat??0,pedal:false,...(person?{driver:person.id}:{})});
    Object.assign(me,daeguPoint(p),{heading,daeguRide:r,gesture:null,wave:0,groundSit:false});
    look(heading+(kind==="cart"?29:0),kind==="cart"?13:10);reset();
    toast(kind==="arc"?"강 쪽은 전망대, 뒤쪽은 카페예요.":kind==="cart"?"강변 산책로에서 천천히 출발하세요.":"앞으로 밀어 함께 페달을 밟아 보세요.");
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
      else if(target?.kind==="hire"){label="전동 카트 타기";alt="2인 자전거 타기";}
      else if(target?.person)label=target.kind==="cart"?"카트 함께 타기":"뒷자리 타기";
    }
    main(label);extra(alt);
  }
  function tick(time,dt,keys,thumb){
    const r=own();
    if(!kind||r?.kind!==kind){clear();return false;}
    const p=here();
    dt=Math.max(0,Math.min(.12,dt));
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
    const power=Math.max(-1,Math.min(1,key("w","ArrowUp")-key("s","ArrowDown")-thumb[1]));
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
      Object.assign(me,{x,y,heading,vx:leader.avatar.vx??0,vy:leader.avatar.vy??0});r.h=v.h;
      return true;
    }
    let assist=0;
    if(kind==="tandem")for(const q of people.values()){
      const a=q.avatar.daeguRide;
      if(a?.kind===kind&&a.start===r.start&&a.driver===session().id&&a.pedal){assist=3;break;}
    }
    const steering=Math.max(-1,Math.min(1,key("d","ArrowRight")-key("a","ArrowLeft")+thumb[0]));
    turn+=(steering-turn)*-Math.expm1(-dt*13);
    const goal=power<0?power*2.1:power*(kind==="cart"?7.4:5.8)+assist;
    speed+=(goal-speed)*-Math.expm1(-dt*(power<0?4:1.85));
    const delta=turn*dt*83*Math.min(1,Math.abs(speed)/1.4)*Math.sign(speed);
    me.heading=(me.heading+delta+360)%360;turnView(delta);
    const vx=Math.sin(me.heading*rad)*speed,vy=-Math.cos(me.heading*rad)*speed;
    const steps=Math.ceil(dt*12)||1;
    for(let i=0;i<steps;i++){
      const q={x:p.x+vx*dt/steps,z:p.z+vy*dt/steps};
      if(!inside(q)||Math.abs(ground(q)-r.h)>.62){speed=0;break;}
      p.x=q.x;p.z=q.z;r.h=ground(q);
    }
    Object.assign(me,daeguPoint(p),{vx:speed?vx:0,vy:speed?vy:0});
    return true;
  }
  return {active:()=>!!kind,walking:()=>walking,cancel:clear,tick,update,
    title:()=>kind==="arc"?"디아크 · 옥상 전망대":kind==="cart"?"강정보 · 전동 카트":kind==="tandem"?"강정보 · 2인 자전거":null};
}
