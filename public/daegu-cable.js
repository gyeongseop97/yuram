import {cableBase,cableTop} from "./daegu-sites.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {lookout,bearing,local,offset,run} from "./daegu-apsan.js";

const pi=Math.PI;
const heights=[cableBase,cableTop].map(p=>surfaceAt(p.x,p.z)+.035);
const climb=heights[1]-heights[0];
// One return pair, including when nobody is riding. Time is the shared
// server clock. Both stations stay open long enough for a group to board.
export const cableDwell=16000,cableRide=49000,cablePeriod=cableDwell+cableRide;
const ease=t=>t*t*(3-2*t);
const clamp=t=>Math.max(0,Math.min(1,t));
const side=line=>line===0?-1:1;
const lateral=line=>side(line)*3.51;
export const cableSupports=[.504,.937];
// The main pylon matches the OSM crossing. A shorter approach guide
// above the shoulder clears the smoothed summit terrain and levels the
// car before it passes under the terminal roof.
const spans=[[0,0],[7/run,0],[.504,climb*.504+12],[.937,climb*.937+22.5],[1-7/run,climb],[1,climb]];
function carriageHeight(t){
  const i=spans.findIndex(([at],i)=>i&&at>=t);
  const [a,h]=spans[i-1],[b,k]=spans[i],v=(t-a)/(b-a);
  return heights[0]+h+(k-h)*v-[0,0,6,5,.16,0][i]*Math.sin(pi*v);
}
export function cablePoint(t,line=0){
  t=clamp(t);
  return {...offset(cableBase,lateral(line),run*t),h:carriageHeight(t),heading:bearing};
}
export function cableClock(line,time){
  const leg=Math.floor(time/cablePeriod),age=time-leg*cablePeriod,uphill=(leg&1)===line;
  const standing=age<cableDwell;
  const f=clamp((age-cableDwell)/cableRide);
  // Four seconds of acceleration and braking, constant cable speed between.
  const d=4000/cableRide;
  const v=(f<d?f*f/(2*d):f>1-d?1-d-(1-f)**2/(2*d):f-.5*d)/(1-d);
  const t=uphill?v:1-v;
  const doors=standing?ease(clamp(Math.min((age-330)/960,(cableDwell-260-age)/960))):0;
  return {...cablePoint(t,line),line,t,doors,open:standing&&age>=1290&&age<cableDwell-1330,
    uphill,at:standing?(uphill?"apsan":"summit"):null,
    seconds:Math.ceil(((standing?cableDwell:cablePeriod)-age)/1000)};
}
export const cableSeats=[-1,1].flatMap(sign=>[-1.12,0,1.12].map(u=>({
  u,v:sign*2.05,y:.446,face:sign>0?180:0
})));
export const cableBounds={u:[-1.37,1.37],v:[-1.43,1.43]};
export const cableDoor=clock=>({u:-side(clock.line)*1.19,v:0});
export function cableExit(clock){
  const u=side(clock.line)*.74;
  const p=offset(clock.at==="summit"?cableTop:cableBase,u,0);
  return {...p,h:surfaceAt(p.x,p.z)+.035,heading:(bearing+(clock.at==="summit"?0:180))%360};
}
export function cableEntrance(p,time){
  for(const [index,q] of [cableBase,cableTop].entries()){
    if((p.x-q.x)**2+(p.z-q.z)**2>5.1)continue;
    const {u,v}=local(q,p.x,p.z);
    if(Math.abs(u)>1.56||Math.abs(v)>1.31)continue;
    const leg=Math.floor(time/cablePeriod);
    const clock=cableClock((leg&1)^index,time);
    // Standing in the waiting area during a run should show the clock
    // for the arriving car, not for the one that departed.
    if(!clock.at)return cableClock(1-clock.line,time);
    return {...clock,open:clock.open&&side(clock.line)*u>=-.68};
  }
  return null;
}
export const cableLabels=[
  {...cableBase,name:"앞산 케이블카 · 큰골",heading:bearing,category:"activity",
    description:"가운데 승강장에서 두 객실을 번갈아 기다리세요. 문이 열린 쪽에 서면 탈 수 있어요."},
  {...cableTop,name:"산정승강장",heading:bearing,category:"activity",
    description:"승강장 끝 오른쪽 숲길을 따라 비파산 능선으로 가면 앞산전망대가 나와요. 돌아갈 때는 같은 승강장에서 하행을 기다리세요."},
  {...lookout,name:"앞산전망대",heading:8,category:"park",
    description:"비파산 능선 끝에서 대구 시가지를 조망해 보세요. 달토끼 옆 아치가 사진 명소예요."}
];
