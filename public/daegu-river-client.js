import {daeguPoint,localDaegu} from "./region-coordinates.js";
import {arc,arcDoor,summit,riverHire,hill,isRiverRide,rentalFleet as riverFleet,riverZone} from "./daegu-river.js";
import {carExit,drivingHeight,onOverpass} from "./daegu-car-motion.js";
import {bikeDepot,bikeFits,clearRide} from "./daegu-road-bike.js";
import {chooseRiver} from "./daegu-river-choice.js";
import {daeguWalkable} from "./daegu-layout.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {cafeInside} from "./daegu-river-cafe.js";
import {obstacleAt,obstacleBox} from "./daegu-obstacles.js";

const rad=Math.PI/180;
const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const ground=p=>surfaceAt(p.x,p.z)+hill(p.x,p.z);
const level=(kind,p,h)=>kind==="roadMoto"?drivingHeight(p.x,p.z,h):ground(p);
const inside=p=>riverZone(p)&&!cafeInside(p)&&daeguWalkable(p);
// Do not step through a guardrail when entering or leaving a parked ride.
function stepClear(p,q){
  const n=Math.max(1,Math.ceil(gap(p,q)/.25));
  for(let i=1;i<=n;i++){
    const x=p.x+(q.x-p.x)*i/n,z=p.z+(q.z-p.z)*i/n;
    if(obstacleAt(x,z,.28,ground({x,z})))return false;
  }
  return true;
}
const clamp=v=>Math.max(-1,Math.min(1,v));
export function alignRiver(p,actor,live){
  const r=p.daeguRide;
  if(!isRiverRide(r))return;
  const driver=r.driver?actor(r.driver):p,a=driver?.daeguRide;
  if(a?.kind!==r.kind||a.driver||a.start!==r.start){delete p.daeguRide;return;}
  // The smoothed network pose can be several metres from the latest snapshot
  // on a slope. Sample the ground where the tyres are actually rendered.
  const steer=live?.start===r.start?live.steer:a.steer;
  p.daeguRide={...r,h:level(r.kind,localDaegu(driver),a.h),steer};
  Object.assign(p,{x:driver.x,y:driver.y,heading:driver.heading,vx:driver.vx,vy:driver.vy,stepping:false,running:false});
}
export function createRiver(hooks,action,direction){
  const {me,people,gameTime,resetInput,focusGame,toast,wakeSync,viewYaw,look,turnView,session,economy,ready,selectRide=chooseRiver}=hooks;
  const own=()=>me.daeguRide,here=()=>localDaegu(me);
  let available=false,target=null,speed=0,turn=0,slope=0,kind=null,walking=false,stopping=false;
  const reset=()=>{me.vx=me.vy=0;me.running=me.blocked=false;resetInput();wakeSync();focusGame();};
  function clear(){
    if(!kind)return;
    if(own()?.kind===kind)delete me.daeguRide;
    speed=turn=slope=0;me.vx=me.vy=0;me.running=walking=stopping=false;kind=null;
  }
  // Store the driver's axle centre, never the rider's dismount point.
  // Passengers can bring their own parked rental without transferring it.
  function park(){
    const r=own();
    if(!isRiverRide(r)||r.driver)return;
    me.parkedRiver={kind:r.kind,start:r.start,x:me.x,y:me.y,heading:me.heading};
  }
  function stop(forced=false){
    if(!kind)return;
    if(kind==="arc")Object.assign(me,daeguPoint(arcDoor),{heading:270}),look(270,7);
    else{
      const r=own(),p=here(),base=level(kind,p,r.h);
      let exit;
      if(kind==="roadMoto"){
        if(!forced&&Math.hypot(me.vx,me.vy)>1){
          stopping=!r.driver;toast(r.driver?"오토바이가 멈춘 뒤 내려 주세요.":"정차한 뒤 다시 눌러 주세요.");return;
        }
        if(!forced&&onOverpass(p.x,p.z,base)){toast("지상 도로에서 내릴 수 있어요.");return;}
        exit=carExit({...p,h:base,heading:me.heading},r.seat);
        if(!exit&&!forced){toast("옆에 내릴 공간이 필요해요.");return;}
      }
      if(!r.driver){
        park();
        toast("주차했어요. 지도에서 위치를 확인하고 옆에서 다시 탈 수 있어요.");
      }
      const side=r.seat%2?90:-90;
      const rear=r.seat>1?-1:1;
      // Prefer the door for this seat, then try the other side and the
      // ends. On the embankment, step along the contour if possible.
      if(exit)Object.assign(me,daeguPoint(exit));
      else if(kind!=="roadMoto")for(const a of [side,-side,180,0,45,-45,135,-135]){
        const h=(me.heading+a)*rad,d=Math.abs(a)===90?1.65:2.15;
        const lane=Math.abs(a)===90&&kind==="cart"?.48*rear:0;
        const q={x:p.x+Math.sin(h)*d+Math.sin(me.heading*rad)*lane,z:p.z-Math.cos(h)*d-Math.cos(me.heading*rad)*lane};
        if(inside(q)&&Math.abs(ground(q)-base)<1.22&&stepClear(p,q)){Object.assign(me,daeguPoint(q));break;}
      }
    }
    clear();reset();
  }
  const freeToBoard=()=>available&&!kind&&!me.groundSit&&(me.x>38700||!cafeInside(here()))&&ready?.();
  const byRental=()=>me.parkedRiver&&gap(here(),localDaegu(me.parkedRiver))<3.5&&stepClear(here(),localDaegu(me.parkedRiver));
  const byHire=()=>gap(here(),riverHire)<6;
  const returnHere=()=>me.parkedRiver?.kind==="roadMoto"?!!bikeDepot(here()):byHire();
  function nearby(){
    if(me.x>38700&&!people.size)return;
    if(!freeToBoard())return;
    const p=here();
    if(gap(p,arcDoor)<4.5)return {kind:"arc"};
    let nearest=4.1,best;
    for(const person of people.values()){
      const r=person.avatar.daeguRide;
      if(!isRiverRide(r)||r.driver||Math.hypot(person.avatar.vx??0,person.avatar.vy??0)>1)continue;
      const d=gap(p,localDaegu(person.position));
      if(d>nearest||!stepClear(p,localDaegu(person.position)))continue;
      if(r.kind==="roadMoto"&&Math.abs(drivingHeight(p.x,p.z)-r.h)>1.45)continue;
      const used=new Set([0]);
      for(const q of people.values()){
        const seat=q.avatar.daeguRide;
        if(seat?.driver===person.id&&seat.start===r.start)used.add(seat.seat);
      }
      let seat=1;while(used.has(seat))seat++;
      if(seat<riverFleet[r.kind].seats.length){nearest=d;best={kind:r.kind,seat,person};}
    }
    return best??(!me.parkedRiver&&byHire()?{kind:"hire"}:null);
  }
  function rent(){
    resetInput();
    selectRide(model=>{
      if(!isRiverRide({kind:model})||model==="roadMoto"||!freeToBoard()||me.parkedRiver||!byHire())return;
      // Let a group take separate vehicles without stacking them at the door.
      for(const dx of [0,-3.6,3.6,-7.2,7.2]){
        const p={x:riverHire.x+dx,z:riverHire.z-2};
        if(!inside(p)||obstacleBox(p.x,p.z,254,riverFleet[model].halfWidth,1.23,ground(p))||
          !clearRide({...p,h:ground(p),heading:254},null,model))continue;
        let taken=false;
        for(const q of people.values()){
          if(isRiverRide(q.avatar.daeguRide)&&gap(localDaegu(q.position),p)<3.4||
            q.avatar.parkedRiver&&gap(localDaegu(q.avatar.parkedRiver),p)<3.4){taken=true;break;}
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
    if(!freeToBoard())return;
    if(!second&&byRental()){
      const parked=me.parkedRiver;
      delete me.parkedRiver;
      return start(parked,localDaegu(parked),parked.heading);
    }
    const t=nearby();
    if(!t||target?.kind!==t.kind||target?.person!==t.person)return;
    if(t.kind==="hire"||second&&t.person&&!me.parkedRiver&&byHire())return rent();
    start(t);
  }
  function giveBack(){
    if(!freeToBoard()||!me.parkedRiver||!byRental()&&!returnHere())return;
    const name=riverFleet[me.parkedRiver.kind].name;
    delete me.parkedRiver;
    toast(name+" 반납을 마쳤어요.");reset();
  }
  function start(t,spawn,parkedHeading){
    kind=t.kind;
    const person=t.person,a=person?.avatar.daeguRide;
    const p=kind==="arc"?summit:person?localDaegu(person.position):spawn;
    const heading=kind==="arc"?270:person?person.position.heading:parkedHeading??254;
    const r={kind,start:a?.start??Math.max(gameTime(),(t.start??-1)+1),h:kind==="arc"?arc.grade+arc.roof:a?.h??level(kind,p)};
    if(isRiverRide(r))Object.assign(r,{seat:t.seat??0,pedal:false,steer:a?.steer??0,...(person?{driver:person.id}:{})});
    Object.assign(me,daeguPoint(p),{heading,daeguRide:r,gesture:null,wave:0,groundSit:false});
    look(heading,kind==="cart"?13:10);reset();
    toast(kind==="roadMoto"&&!person?"정차하면 친구도 뒷자리에 탈 수 있어요.":parkedHeading!=null?"다시 탔어요.":kind==="arc"?"강 쪽은 전망대, 뒤쪽은 카페예요.":kind==="tandem"?"앞으로 밀어 함께 페달을 밟아 보세요.":
      person?"동승했어요. 운전은 친구에게 맡기세요.":"잠시 멈추면 친구도 옆에서 탈 수 있어요.");
  }
  const main=action("river",()=>board()),extra=action("river-extra",()=>board(true));
  const drop=action("river-return",giveBack);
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
        if(!me.parkedRiver&&byHire())alt="탈것 대여";
      }
    }
    const parked=me.parkedRiver&&!kind&&freeToBoard();
    const near=parked&&byRental();
    if(near){alt=label;label="타기";}
    drop(parked&&(near||returnHere())?"반납하기":null);
    main(label);extra(alt);
  }
  function tick(time,dt,keys,thumb,pad){
    const r=own();
    if(!kind||r?.kind!==kind){clear();return false;}
    const p=here();
    dt=Math.max(0,Math.min(.25,dt));
    if(kind==="arc"){
      const d=direction(keys,thumb,viewYaw()),v=3+2*hooks.runBlend();
      const fits=(x,z)=>((x-arc.x)/10)**2+((z-arc.z)/19)**2<1&&
        (Math.abs(z-arc.z)>7.1||x<arc.x-1.5||x>arc.x+8)&&
        (Math.abs(x-arc.x-3)>2||Math.abs(z-arc.z)>14)&&!obstacleAt(x,z,.28,r.h);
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
      if(v?.kind!==kind||v.driver||v.start!==r.start){
        const parked=leader?.avatar.parkedRiver;
        if(parked?.kind===kind&&parked.start===r.start)
          Object.assign(me,{x:parked.x,y:parked.y,heading:parked.heading});
        stop(true);return false;
      }
      for(const q of people.values()){
        const ticket=q.avatar.daeguRide;
        if(ticket?.driver===r.driver&&ticket.start===r.start&&ticket.seat===r.seat&&q.id<session().id){
          toast("이미 다른 사람이 앉았어요.");stop(true);return false;
        }
      }
      const {x,y,heading}=leader.position;
      turnView((heading-me.heading+540)%360-180);
      Object.assign(me,{x,y,heading,vx:leader.avatar.vx??0,vy:leader.avatar.vy??0});
      r.h=level(kind,localDaegu(me),v.h);r.steer=leader.drawnRiver?.start===r.start?leader.drawnRiver.steer:v.steer;
      return true;
    }
    let assist=0;
    if(kind==="tandem")for(const q of people.values()){
      const a=q.avatar.daeguRide;
      if(a?.kind===kind&&a.start===r.start&&a.driver===session().id&&a.pedal){assist=3;break;}
    }
    if(!dt)return true;
    const steering=clamp(key("d","ArrowRight")-key("a","ArrowLeft")+(pad?.split?pad.turn:thumb[0]));
    const spec=riverFleet[kind],limit=spec.kph/3.6,road=kind==="roadMoto";
    if(stopping&&!speed)stopping=false;
    const demand=pad?.brake||stopping?0:power<0?power*2.7:kind==="tandem"?power*(limit-3)+assist:power*limit;
    const steps=Math.ceil(dt*(road?Math.max(60,Math.abs(speed)*3):60)),step=dt/steps;
    let delta=0;
    for(let i=0;i<steps;i++){
      turn+=(steering-turn)*-Math.expm1(-step*(steering*turn<=0?21:15));
      const goal=demand*(1-(road?.075:.16)*turn*turn);
      const braking=pad?.brake||stopping||speed*goal<0;
      const rate=braking?(road?17:13):Math.abs(goal)>Math.abs(speed)?
        spec.accel*(road?1-.63*(speed/limit)**2:1):road?2.1+Math.abs(speed)*.085:3+Math.abs(speed)*.28;
      const uphill=Math.max(-.42,Math.min(.42,slope*Math.sign(speed)));
      const accel=Math.max(1.4,rate-9*uphill*Math.sign((goal-speed)*speed));
      speed+=clamp((goal-speed)/(accel*step))*accel*step;
      if(Math.abs(speed)<.001){speed=0;continue;}
      const yaw=turn*spec.turn*step*clamp(speed/3.5)/(road?1+.046*Math.abs(speed):1);
      const h=(me.heading+delta+yaw*.5)*rad,d=speed*step;
      const q={x:p.x+Math.sin(h)*d,z:p.z-Math.cos(h)*d};
      // Sweep the leading axle in short steps. A head-on stop must still
      // permit backing away from a shoreline or a vertical retaining wall.
      const u=Math.sin(h)*Math.sign(d),v=-Math.cos(h)*Math.sign(d);
      const width=spec.halfWidth;
      const x=q.x+u,z=q.z+v;
      const y=level(kind,q,r.h);
      const blocked=road?!bikeFits({...q,h:y,heading:me.heading+delta+yaw},{...p,heading:me.heading+delta}):
        !inside(q)||!inside({x:x-v*width,z:z+u*width})||!inside({x:x+v*width,z:z-u*width})||
        Math.abs(ground({x,z})-y)>.75||obstacleBox(q.x,q.z,me.heading+delta+yaw,width,1.23,y)||
        !clearRide({...q,h:y,heading:me.heading+delta+yaw},{...p,heading:me.heading+delta},kind);
      if(blocked||Math.abs(y-r.h)>.18+Math.abs(d)*.55){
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
  function cancel(){
    if(!session?.())delete me.parkedRiver;
    else if(kind)park();
    clear();
  }
  return {active:()=>!!kind,motorized:()=>isRiverRide(own())&&kind!=="tandem",walking:()=>walking,cancel,tick,update,
    title:()=>kind==="arc"?"디아크 · 옥상 전망대":kind?riverFleet[kind].name+" · "+Math.round(Math.hypot(me.vx,me.vy)*3.6)+" km/h":null};
}
