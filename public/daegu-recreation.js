import {daeguPoint,localDaegu} from "./region-coordinates.js";
import {createSportRide,advanceSkater,iceTrick,iceEvent} from "./outdoor-sports.js";
import {parkPoint,parkCoords,nearestWater,leavePool,swimLimit,poolSurface,slidePose} from "./daegu-pools.js";
import {swimSpeed} from "./beach-swimming.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {daeguWalkable} from "./daegu-layout.js";
import {tennisNear,createTennis} from "./daegu-tennis.js";
import {createRiver} from "./daegu-river-client.js";
export {alignRiver} from "./daegu-river-client.js";

export const track={...daeguPoint({x:-2946,z:2643}),rx:33.72,ry:33.72};
const rad=Math.PI/180,tau=2*Math.PI;
const level=surfaceAt(-2998,2488);
const waterHeight=level+poolSurface;
function action(id,press){
  const b=document.createElement("button");
  b.type="button";b.id="daegu-"+id;b.className="primary activity-button";b.hidden=true;
  b.onclick=()=>{if(!b.hidden)press();};
  document.getElementById("context-actions").append(b);
  return label=>{
    b.hidden=!label;
    if(label&&b.dataset.label!==label)b.textContent=b.dataset.label=label;
  };
}
function direction(keys,thumb,view){
  const key=(k,a)=>Number(keys.has(k)||keys.has(a));
  const side=thumb[0]+key("d","ArrowRight")-key("a","ArrowLeft");
  const ahead=-thumb[1]+key("w","ArrowUp")-key("s","ArrowDown");
  const h=view*rad,n=Math.max(1,Math.hypot(side,ahead));
  return {x:(side*Math.cos(h)+ahead*Math.sin(h))/n,y:(side*Math.sin(h)-ahead*Math.cos(h))/n};
}
export function createRecreation(hooks){
  const {me,people,gameTime,resetInput,focusGame,toast,wakeSync,viewYaw,look,splash,runBlend}=hooks;
  let activity=null,available=false;
  const river=createRiver(hooks,action,direction);
  const radius=()=>Math.hypot(me.x-track.x,me.y-track.y);
  const coords=()=>{const p=localDaegu(me);return parkCoords(p.x,p.z);};
  const state=()=>me.daeguRide;
  function location(){
    if(!available||me.daeguRide||me.sport||me.groundSit)return;
    if(radius()<=33.1)return {kind:"inline"};
    const {x,z}=localDaegu(me);
    if(Math.abs(z-2094)<68&&Math.abs(x+2880)<75){
      const court=tennisNear(me,people);
      if(court)return {kind:"tennis",court};
    }
    if(Math.abs(x+2998)<79&&Math.abs(z-2488)<66){
      const {u,v}=coords(),q=nearestWater(u,v);
      if(q.distance<6.5)return {kind:"pool",...q,u,v};
    }
  }
  function sync(){resetInput();focusGame();wakeSync();}
  function begin(info){
    if(!info||activity)return;
    const {kind}=info,now=gameTime(),p=localDaegu(me);
    Object.assign(me,{vx:0,vy:0,blocked:false,groundSit:false,running:false,gesture:null,wave:0,kick:0});
    activity={kind};
    if(kind==="tennis"){
      activity.game=createTennis({...hooks,court:info.court});
    }else if(kind==="inline"){
      activity.ride=createSportRide("skate");
      Object.assign(activity,{laps:0,progress:0});
      me.sport="skate";
      me.daeguRide={kind,start:now,h:surfaceAt(p.x,p.z)+.034};
      toast("붉은 트랙을 한 바퀴 돌아 보세요. 방향을 놓아도 바퀴가 굴러가요.");
    }else{
      const lane=info.pool==="lanes";
      let {u,v}=swimLimit(info.pool,info.u,info.v);
      if(lane)v=Math.max(-17.1,Math.min(17.1,Math.round((v-1.9)/3.8)*3.8+1.9));
      const goal=parkPoint(lane?(u<33?59:7):-30,lane?v:0),start=parkPoint(u,v);
      const heading=(Math.atan2(goal.x-start.x,start.z-goal.z)/rad+360)%360;
      Object.assign(me,daeguPoint(start),{heading});
      me.daeguRide={kind,start:now,pool:info.pool,h:waterHeight,splash:now};
      activity.ends=0;activity.end=u<10?-1:u>56?1:0;
      look(heading,10);splash();
      toast(lane?"반대편 벽까지 수영해 보세요. 달리기 모드로 더 빠르게 헤엄쳐요.":"원형 풀에서 자유롭게 수영하거나 슬라이드를 타 보세요.");
    }
    sync();
  }
  function cancel(){
    river.cancel();
    if(!activity)return;
    activity.game?.stop();
    if(activity.kind==="inline"){
      delete me.sport;delete me.sportPush;delete me.sportMove;delete me.sportAt;
    }
    if(state()?.kind===activity.kind)delete me.daeguRide;
    activity=null;me.vx=me.vy=0;me.running=false;
  }
  function stop(){
    if(!activity)return;
    const r=state();
    if(r?.kind==="pool"){
      const {u,v}=coords();
      let spot=leavePool(r.pool,u,v);
      if(!daeguWalkable(spot))spot=parkPoint(2,0);
      Object.assign(me,daeguPoint(spot));
      splash();
    }else if(activity.kind==="inline"&&activity.laps)toast("인라인 "+activity.laps+"바퀴 완주!");
    cancel();sync();
  }
  function slide(){
    const r=state();if(r?.kind!=="pool"||r.pool!=="lagoon"||r.slide)return;
    activity.side=activity.side===1?-1:1;
    r.side=activity.side;r.slide=gameTime();me.vx=me.vy=0;
    const p=slidePose(0,r.side);
    Object.assign(me,daeguPoint(p),{heading:p.heading});r.h=level+p.h;
    look(p.heading,17);sync();
  }
  function main(){
    if(!activity)return begin(location());
    if(activity.kind==="tennis")activity.game.swing();
    else if(activity.kind==="inline"){iceTrick(activity.ride,me,"spin",gameTime());wakeSync();}
    else if(state()?.pool==="lagoon")slide();
    else stop();
    focusGame();
  }
  function extra(){
    if(!activity){
      const s=location();
      if(s?.kind==="pool"&&s.pool==="lagoon"){begin(s);slide();}
    }else if(activity.kind==="inline"){iceTrick(activity.ride,me,"hop",gameTime());wakeSync();focusGame();}
  }
  const primary=action("play",main),secondary=action("trick",extra),exit=action("finish",stop);
  function update(free){
    river.update(free&&!activity);
    if(activity&&state()?.kind!==activity.kind)cancel();
    available=free;
    const info=location(),kind=activity?.kind,r=state();
    primary(!free?null:kind==="tennis"?activity.game.action():kind==="inline"?"회전 묘기":
      kind==="pool"?(r.slide?null:r.pool==="lagoon"?"슬라이드":"물 밖으로"):
      info?.kind==="tennis"?"테니스 치기":info?.kind==="inline"?"인라인 신기":info?"수영하기":null);
    secondary(!free?null:kind==="inline"?"점프":info?.pool==="lagoon"?"슬라이드":null);
    exit(!free?null:kind==="tennis"?"경기 끝내기":kind==="inline"?"벗기":
      kind==="pool"&&r.pool==="lagoon"&&!r.slide?"물 밖으로":null);
  }
  function skate(time,dt,input){
    const s=activity,oldRadius=radius(),a=Math.atan2(me.y-track.y,me.x-track.x);
    const steps=Math.max(1,Math.ceil(dt*90));
    for(let i=0;i<steps;i++)advanceSkater(s.ride,me,dt/steps,input,time,track);
    me.vx=s.ride.vx;me.vy=s.ride.vy;
    const b=Math.atan2(me.y-track.y,me.x-track.x);
    if(oldRadius<19||radius()<19)s.progress=0;
    else s.progress+=Math.atan2(Math.sin(b-a),Math.cos(b-a));
    if(Math.abs(s.progress)>=tau){
      s.progress-=Math.sign(s.progress)*tau;s.laps++;
      toast("인라인 "+s.laps+"바퀴 완주!");
    }
    if(me.sportMove&&!iceEvent(me,time)){delete me.sportMove;delete me.sportAt;}
    const p=localDaegu(me);state().h=surfaceAt(p.x,p.z)+.034;
  }
  function swim(time,dt,input){
    const r=state();
    if(r.slide){
      const p=slidePose(time-r.slide,r.side);
      r.h=level+p.h;Object.assign(me,daeguPoint(p),{heading:p.heading});
      hooks.turnView?.((p.heading-(activity.yaw??p.heading)+540)%360-180);activity.yaw=p.heading;
      if(p.done){
        r.h=waterHeight;r.splash=time;delete r.slide;delete r.side;delete activity.yaw;
        me.vx=Math.sin(p.heading*rad)*3;me.vy=-Math.cos(p.heading*rad)*3;splash();
      }
      return;
    }
    const blend=runBlend(),speed=swimSpeed(blend),ease=1-Math.exp(-dt*6);
    me.vx+=(input.x*speed-me.vx)*ease;me.vy+=(input.y*speed-me.vy)*ease;
    const p=localDaegu(me),dest=parkCoords(p.x+me.vx*dt,p.z+me.vy*dt);
    const {u,v}=swimLimit(r.pool,dest.u,dest.v);
    const q=parkPoint(u,v);
    if(dt>0){me.vx=(q.x-p.x)/dt;me.vy=(q.z-p.z)/dt;}
    const moving=Math.hypot(me.vx,me.vy)>.06;
    if(!moving)me.vx=me.vy=0;
    else{
      const target=Math.atan2(me.vx,-me.vy)/rad;
      me.heading=(me.heading+((target-me.heading+540)%360-180)*(1-Math.exp(-dt*10))+360)%360;
    }
    Object.assign(me,daeguPoint(q));me.running=moving&&blend>.5;
    if(r.pool==="lanes"){
      const end=u<8.25?-1:u>57.75?1:0;
      if(end&&activity.end===-end){activity.ends++;toast("수영 "+activity.ends*50+"m 완주!");}
      if(end)activity.end=end;
    }
  }
  function tick(time,dt,keys,thumb,pad){
    if(river.active())return river.tick(time,dt,keys,thumb,pad);
    if(!activity)return false;
    if(state()?.kind!==activity.kind){cancel();return false;}
    dt=Math.min(.12,Math.max(0,dt));
    if(activity.game)activity.game.tick(time,dt,keys,thumb);
    else{
      const input=direction(keys,thumb,viewYaw());
      if(activity.kind==="inline")skate(time,dt,input);
      else swim(time,dt,input);
    }
    return true;
  }
  function title(){
    if(river.active())return river.title();
    if(!activity||state()?.kind!==activity.kind)return null;
    if(activity.game)return activity.game.title();
    if(activity.kind==="inline")return "인라인 · "+(activity.ride.speed*3.6).toFixed(0)+"km/h · "+activity.laps+"바퀴";
    return state().slide?"두류 슬라이드":state().pool==="lanes"?(activity.ends?"수영 · "+activity.ends*50+"m 완주":"두류수영장 · 50m 레인"):"두류 물놀이장";
  }
  return {update,tick,title,cancel,motorized:river.motorized,active:()=>!!activity||river.active(),walking:()=>river.active()?river.walking():activity?.game?.walking()??
    (activity?.kind==="pool"&&Math.hypot(me.vx,me.vy)>.06),
    space(){if(activity?.game)main();else if(activity?.kind==="inline")extra();}};
}
