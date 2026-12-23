import {places as hubs,railStops as stations,project} from "./daegu-sites.js";
import {rails} from "./daegu-geography.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {grade} from "./daegu-grade.js";

const main=rails.reduce((a,b)=>a.points.length>b.points.length?a:b).points;
const line=[],distances=[];
export const railLine=line;
for(const p of main){
  const prev=line.at(-1);
  const len=prev?Math.hypot(p.x-prev.x,p.z-prev.z):0;
  if(prev&&len<.01)continue;
  line.push({...p,h:grade(p.x,p.z)+14.5});distances.push((distances.at(-1)??0)+len);
}
export const railLength=distances.at(-1);
// The ground survey includes buildings. Limit the gradient of the elevated
// guideway without reducing the minimum clearance over the road.
for(const sign of [1,-1]){
  for(let i=sign>0?1:line.length-2;i>=0&&i<line.length;i+=sign){
    line[i].h=Math.max(line[i].h,line[i-sign].h-Math.abs(distances[i]-distances[i-sign])*.043);
  }
}
export const marks=stations.map(id=>{
  const q=hubs[id];let closest=Infinity,d=0;
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],dx=b.x-a.x,dz=b.z-a.z;
    const t=Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.z-a.z)*dz)/(dx*dx+dz*dz)));
    const dist=Math.hypot(q.x-a.x-dx*t,q.z-a.z-dz*t);
    if(dist<closest){closest=dist;d=distances[i-1]+(distances[i]-distances[i-1])*t;}
  }
  return d;
});
export function railPoint(d){
  let lo=0,hi=line.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(distances[mid]>d)hi=mid;else lo=mid;}
  const a=line[lo],b=line[hi],t=(d-distances[lo])/(distances[hi]-distances[lo]);
  return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,h:a.h+(b.h-a.h)*t,heading:Math.atan2(b.x-a.x,a.z-b.z)*180/Math.PI};
}
// Three-car trains share the same clock across local, remote and scenery
// views. Look across a wheelbase for the tangent at a polyline junction.
export function railTrack(d,sign=1){
  const p=railPoint(d),a=railPoint(d-7),b=railPoint(d+7);
  const yaw=Math.atan2(b.x-a.x,b.z-a.z);
  if(sign<0){p.x-=4.38*Math.cos(yaw);p.z+=4.38*Math.sin(yaw);}
  p.heading=(540-yaw*180/Math.PI+(sign<0?180:0))%360;
  p.pitch=Math.atan2((b.h-a.h)*sign,14);
  return p;
}
const dwell=9200,accel=4700;
const runMs=marks.slice(1).map((d,i)=>Math.round((d-marks[i])*33)+accel);
export const railDuration=runMs.reduce((n,t)=>n+dwell+t,0);
// Symmetric constant acceleration and braking, with a constant-speed middle.
// Resolve from the server start time so skipped frames never skip a station.
export function railMotion(from,to,elapsed){
  let i=stations.indexOf(from);
  const end=stations.indexOf(to),sign=Math.sign(end-i);
  if(i<0||end<0||!sign)return null;
  let time=Math.max(0,elapsed);
  while(i!==end){
    const j=i+sign,ms=runMs[Math.min(i,j)];
    if(time<dwell)return {d:marks[i],sign,standing:true,doorAge:time,current:stations[i],next:stations[j],
      doors:Math.min(1,Math.max(0,time-350)/800,(dwell-time)/720),seconds:Math.ceil((dwell-time)/1000)};
    time-=dwell;
    if(time<ms){
      const left=ms-time;
      const u=(time<accel?time*time/(2*accel):left<accel?ms-accel-left*left/(2*accel):time-accel/2)/(ms-accel);
      return {d:marks[i]+u*(marks[j]-marks[i]),sign,current:stations[i],next:stations[j],
        seconds:Math.ceil(left/1000),doors:0};
    }
    time-=ms;i=j;
  }
  return {d:marks[i],sign,current:to,standing:true,done:true,sinceArrival:time,doors:Math.min(1,Math.max(0,time-350)/800),seconds:0};
}

// Daegu Transportation Corporation, street elevators by station.
// https://www.data.go.kr/data/15152978/fileData.do (lat, lon pairs)
// Namsan has its concourse at street level.
const coords=[
  [35.8920214,128.5534817],
  [35.88997024,128.5613791,35.88966625,128.5610215],
  [35.88868961,128.5680261],
  [35.88776959,128.5744613],
  [35.88381237,128.5812401,35.88372865,128.5816094],
  [35.87565498,128.5819084,35.87558201,128.5823166],
  [35.86959911,128.5820925,35.86959714,128.5824135],
  [35.86395411,128.5822127,35.86402184,128.5825434],
  [],
  [35.85712624,128.5901883,35.85677881,128.5902256],
  [35.85552265,128.5994878,35.85526836,128.5994661],
  [35.85518206,128.6061032,35.85491984,128.6061698],
  [35.85446653,128.6162835,35.8541823,128.616311],
  [35.85266708,128.6252572],
  [35.84547432,128.6245459],
  [35.83952171,128.6239209],
  [35.83171546,128.6232611],
  [35.82530036,128.6316672],
  [35.82105299,128.6401608,35.82081258,128.6399484],
  [35.81853465,128.6468886,35.81810352,128.6469488]
];
const pi=Math.PI;
// The measured points locate the entrances, but the simplified carriageways
// cut into some shafts and landings. Shift those banks across the station
// frame to the adjoining verge. The hall, lift, and map use the same point.
const liftOffsets={
  gongdan:[-9.5],wondae:[-8.75],myeongdeok:[.5,-1.25],geondeul:[4.25,1.7],
  daebong:[0,-1.25],hwanggeum:[4.25],lakeRail:[1.75],beommul:[0,-5.25]
};
export const railStations=marks.map((d,i)=>{
  const p=railPoint(d),yaw=pi-p.heading*pi/180,id=stations[i],q=hubs[id],c=Math.cos(yaw),s=Math.sin(yaw);
  const arrival=(q.x-p.x)*c-(q.z-p.z)*s;
  const hall=id==="namsan"?surfaceAt(p.x,p.z)+.08:p.h-5.9;
  const entrances=[],pair=coords[i];
  for(let j=0;j<pair.length;j+=2){
    const q=project(pair[j],pair[j+1]),v=(q.x-p.x)*s+(q.z-p.z)*c;
    // Clear the upper lift and its door landing.
    const u=(id==="daebong"&&j===2?-10.8:(q.x-p.x)*c-(q.z-p.z)*s)+(liftOffsets[id]?.[j/2]??0);
    const x=p.x+u*c+v*s,z=p.z-u*s+v*c;
    const bridgeZ=id==="daebong"&&!j?-16:(id==="beom"||id==="manpyeong")&&v>0?16:v-Math.sign(v)*3.1;
    entrances.push({x,z,u,v,bridgeZ,yaw:yaw+(v>0?pi:0),h:surfaceAt(x,z)});
  }
  return {...p,id,d,yaw,c,s,arrival,hall,entrances};
});
export function railLocal(p,x,z,h){return {x:p.x+x*p.c+z*p.s,z:p.z-x*p.s+z*p.c,h}}
const headway=34500;
const elapsedAt=(time,sign)=>((time-(sign<0?15700:0))%headway+headway)%headway;
const offsets=[0];
for(const ms of runMs)offsets.push(offsets.at(-1)+ms+dwell);
export function platformClock(id,sign,time){
  const n=stations.indexOf(id),offset=sign>0?offsets[n]:railDuration-offsets[n];
  const age=elapsedAt(time-offset,sign),open=age>=1150&&age<dwell-1450;
  return {age,open,start:time-age,epoch:Math.round(time-age-offset),seconds:Math.ceil((open?dwell-1450-age:age<1150?1150-age:headway+1150-age)/1000)};
}
export function eachTrain(time,visit){
  for(const sign of [1,-1]){
    const from=sign>0?stations[0]:stations.at(-1),to=sign>0?stations.at(-1):stations[0];
    for(let t=elapsedAt(time,sign);t<railDuration+dwell;t+=headway){
      const phase=railMotion(from,to,t);
      if(phase.done)phase.doors=Math.min(1,(t-railDuration)/1150,(railDuration+dwell-t)/720);
      visit(phase);
    }
  }
}
export function hallPlan(p){
  const mid=-2.19,runs=[[mid-6.71,mid+6.71,-25.97,25.97]];
  for(const {u,v,bridgeZ} of p.entrances){
    const z=bridgeZ??v-Math.sign(v)*3.1;
    runs.push([mid-1.92,mid+1.92,Math.min(0,z)-1.92,Math.max(0,z)+1.92],
      [Math.min(u,mid)-1.92,Math.max(u,mid)+1.92,z-1.92,z+1.92],
      [u-1.92,u+1.92,Math.min(v,z)-1.92,Math.max(v,z)+1.92]);
  }
  return runs;
}
const routes=new Map();
export const stationFor=id=>railStations[stations.indexOf(id)];
export const platformX=sign=>sign>0?3:-7.38;
export const streetStops=railStations.flatMap(p=>(p.entrances.length?p.entrances:
  [1,-1].map(sign=>({u:platformX(sign),v:20*sign,h:p.hall}))).map((e,entry)=>{
  const pos=railLocal(p,e.u,e.v-Math.sign(e.v)*3.1,e.h);
  return {...pos,entry,id:p.id,heading:(p.heading+(e.v<0?180:0)+360)%360};
}));
function route(p,sign,entry){
  const key=p.id+":"+sign+":"+entry;
  if(routes.has(key))return routes.get(key);
  const e=p.entrances[entry],x=platformX(sign),z=20*sign;
  if(!e&&p.entrances.length)return null;
  let end=0,current;
  const steps=[];
  function step(u,v,h,stage,ms,doors=0,face=0){
    const next={...railLocal(p,u,v,h),doors};
    if(current){
      const dx=next.x-current.x,dz=next.z-current.z,walk=Math.hypot(dx,dz);
      const length=ms??walk*277;
      if(length>1){
        const heading=walk>.01?Math.atan2(dx,-dz)*180/pi:p.heading+(face>0?180:0);
        steps.push({a:current,b:next,stage,heading,walk,length,start:end,end:end+length});
        end+=length;
      }
    }
    current=next;
  }
  function elevator(u,v,low,high,stage){
    const face=Math.sign(v),front=v-3.1*face;
    step(u,front,low,stage,520,1,face);
    step(u,v,low,stage,1020,1,face);
    step(u,v,low,stage,840,0,face);
    step(u,v,high,stage,1600+(high-low)*160,0,face);
    step(u,v,high,stage,750,1,face);
    step(u,front,high,stage,1080,1,face);
    step(u,front,high,stage,550,0,face);
  }
  if(e){
    step(e.u,e.v-Math.sign(e.v)*3.1,e.h,"street");
    elevator(e.u,e.v,e.h,p.hall,"street");
    step(e.u,e.bridgeZ,p.hall,"hall");
    step(-2.19,e.bridgeZ,p.hall,"hall");
    step(-2.19,16.9*sign,p.hall,"hall");
  }else if((entry===0)!==(sign>0)){
    step(platformX(-sign),-16.9*sign,p.hall,"hall");
    step(-2.19,-16.9*sign,p.hall,"hall");
    step(-2.19,16.9*sign,p.hall,"hall");
  }
  step(x,16.9*sign,p.hall,"hall");
  elevator(x,z,p.hall,p.h+.08,"upper");
  step(x,13.46*sign,p.h+.08,"platform");
  const path={steps,duration:end};routes.set(key,path);return path;
}
export function liftPose(r,time){
  const p=stationFor(r.from);
  if(!p||Math.abs(r.sign)!==1)return null;
  if(r.stage){
    const upper=r.stage==="upper",e=upper?{u:platformX(r.sign),v:20*r.sign,h:p.hall}:p.entrances[r.entry];
    if(!e)return null;
    const high=upper?p.h+.08:p.hall,run=1600+Math.abs(high-e.h)*160,duration=run+1500;
    const elapsed=Math.min(duration,Math.max(0,time-r.start));
    const t=Math.max(0,Math.min(1,(elapsed-750)/run));
    const h=e.h+(high-e.h)*(r.back?1-t*t*(3-2*t):t*t*(3-2*t));
    return {...railLocal(p,e.u,e.v,h),heading:(p.heading+(e.v>0?180:0)+360)%360,
      stage:r.stage,doors:Math.max(0,1-Math.min(elapsed,duration-elapsed)/750),walking:false,
      duration,seconds:Math.ceil((duration-elapsed)/1000),done:elapsed>=duration};
  }
  const path=route(p,r.sign,r.entry??0);if(!path)return null;
  const {steps}=path;
  const last=steps.at(-1),arrival=13.46*r.sign;
  const initial=r.back&&Number.isFinite(r.approach)?r.approach:arrival;
  const duration=path.duration-last.length+Math.abs(16.9*r.sign-initial)*277;
  const elapsed=Math.min(duration,Math.max(0,time-r.start));
  const t=r.back?duration-elapsed:elapsed;
  if(r.back&&t>last.start){
    const v=initial+Math.sign(16.9*r.sign-initial)*elapsed/277;
    const heading=(p.heading+(initial>16.9*r.sign?180:0)+360)%360;
    return {...railLocal(p,platformX(r.sign),v,p.h+.08),heading,stage:"platform",walking:true,
      duration,seconds:Math.ceil(t/1000),done:false,doors:0};
  }
  const s=steps.find(s=>s.end>=t)??steps.at(-1);
  const f=Math.max(0,Math.min(1,(t-s.start)/s.length)),u=s.walk?f:f*f*(3-2*f);
  const mix=key=>s.a[key]+(s.b[key]-s.a[key])*u;
  return {x:mix("x"),z:mix("z"),h:mix("h"),doors:mix("doors"),stage:s.stage,
    heading:(s.heading+(s.walk&&r.back?180:0)+360)%360,walking:s.walk>.01,
    done:elapsed>=duration,duration,seconds:Math.ceil((duration-elapsed)/1000)};
}
