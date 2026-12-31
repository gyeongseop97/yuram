import {places,metroEntrances,project} from "./daegu-sites.js";
import {cityLines,validCityTrip} from "./daegu-services.js";
import {daeguPoint} from "./region-coordinates.js";
import {grade} from "./daegu-grade.js";
import {metroCentres,metroGates} from "./daegu-metro.js";
import {dalguStops} from "./daegu-dalgu-stops.js";

// Simplified sightseeing services on the game's clock, not public timetables.
// Metro platforms serving KTX/Line 3 are connected to the game's existing hubs.
// Additional stations follow public station coordinates rounded to local metres.
const added={
  sincheonRail:{...project(35.87453,128.61724),name:"신천역"},
  chilseong:{...project(35.87616,128.60488),name:"칠성시장역"},
  hospital:{...project(35.86310,128.60316),name:"경대병원역"}
};
export const lineNames={red:"1호선",green:"2호선",scenic:"유람 01"};
// Train positions come from station centres. Boarding and street-level
// arrivals instead use numbered entrance locations on either pavement.
const exits=new Map(),gates=new Map(),bin=(x,z)=>Math.floor(x/64)*2048+Math.floor(z/64);
function registerGate(q){
  const key=bin(q.x,q.z);
  if(!gates.has(key))gates.set(key,[]);
  gates.get(key).push(q);
}
const stationByName=new Map(Object.entries(metroCentres).map(([id,p])=>[p.name,id]));
for(const p of [...metroGates,...dalguStops]){
  if(!p.exit)continue;
  const id=p.station??stationByName.get(p.name);
  // Stand on pavement just outside the first stair. Compact markers
  // have no stairway and use the ground directly in front of the sign.
  const approach=p.compact?0:4.6;
  const q={id,x:p.x-approach*Math.cos(p.yaw),z:p.z+approach*Math.sin(p.yaw),
    name:p.name,exit:p.exit,kind:"metro",heading:(270-p.yaw*180/Math.PI+360)%360};
  if(!exits.has(id))exits.set(id,[]);
  exits.get(id).push(q);
  registerGate(q);
}
const subway=[...new Set([...cityLines.red,...cityLines.green])].map(id=>{
  const options=exits.get(id),centre=metroCentres[id];
  options.sort((a,b)=>a.exit-b.exit);
  const hub=metroEntrances[id]??added[id]??places[id];
  if(!hub){
    const d=p=>(p.x-centre.x)**2+(p.z-centre.z)**2;
    return options.reduce((best,p)=>d(p)<d(best)?p:best);
  }
  const q={id,x:hub.x,z:hub.z,name:centre.name,heading:hub.heading??0,kind:"metro"};
  if(metroEntrances[id]?.number)q.exit=Number(metroEntrances[id].number);
  options.unshift(q);
  registerGate(q);
  return q;
});
export const metroExits=id=>exits.get(id);

// Local road centreline from daegu-geography.js © OpenStreetMap contributors.
// ODbL 1.0 https://www.openstreetmap.org/copyright
const centre=[[-1482,-56.6],[-1449,-132.8],[-1447.2,-167.2],[-1394.5,-168.5],[-1302.1,-175.5],
  [-1203.9,-184.3],[-1191.6,-184.9],[-1010.4,-193.3],[-967,-182.5],[-938,-174.6],
  [-763.8,-128],[-738.5,-126.6],[-714,-124.9],[-700.8,-125.8],[-588.7,-151.1],
  [-407.9,-183.4],[-395.6,-185.3],[-230,-215.3],[-144.5,-229.6],[-137.7,-231.1],
  [-127,-228.6],[-122.1,-228],[-28.4,-216.2],[-22.8,-215.5],[10.9,-211],
  [13.7,-210.6],[18.9,-209.9],[38.4,-207.1],[167.3,-187.8],[227.3,-175.3],
  [281.5,-160.9],[397.7,-131.7],[434.4,-122.3],[552.3,-89.2],[561.5,-86.6],
  [632.7,-68],[643.2,-65.3],[747,-38.1],[773.5,-31.2],[771.8,-20.8],
  [769,-4.4],[766.1,13],[757.1,80.5],[739.2,166.9],[716.9,300.5],
  [705,356.1],[693.7,408.5],[685.7,446.7],[667.9,530.6],[657,580.2],
  [651.1,612.5],[651.9,622.9],[651.9,644.5],[668,648.7],[676.4,650.8],
  [676.6,650.9],[683.5,652.6],[702,656.8],[720.4,661],[774.3,673.9],
  [854,694],[873.7,699.2],[953.4,718.8],[1033.9,739.9],[1058.2,746.8],
  [1070.6,750.3],[1095.8,758.9],[1105.4,764.1]];
const rad=Math.PI/180,dist=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const clamp=n=>Math.min(1,Math.max(0,n));
const direction=(a,b)=>(Math.atan2(b.x-a.x,a.z-b.z)/rad+360)%360;
function curve(points){
  const d=[0];
  for(let i=1;i<points.length;i++)d.push(d[i-1]+dist(points[i-1],points[i]));
  function at(x){
    let l=0,r=d.length-1;
    while(r-l>1){const m=(r+l)>>1;if(d[m]<=x)l=m;else r=m;}
    const a=points[l],b=points[r],u=clamp((x-d[l])/(d[r]-d[l]));
    return {x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u};
  }
  // Sample the two axles and follow their midpoint round tight turns.
  function pose(x,sign){
    const a=at(x-3.7),b=at(x+3.7),heading=sign===1?direction(a,b):direction(b,a);
    return {x:(a.x+b.x)/2,z:(a.z+b.z)/2,heading};
  }
  return {d,pose};
}
const road=curve(centre.map(([x,z])=>({x,z})));
const indices=[0,6,21,29,46,67],busNames=["서문시장","서문시장역","중앙로역","2·28기념중앙공원","삼덕동","김광석길"];
const busMark=indices.map(i=>road.d[i]);
function onRoad(x,sign){
  const p=road.pose(x,sign);
  const lateral=1.52+6.28*clamp((x-road.d[52])/83);
  p.x+=lateral*Math.cos(p.heading*rad);p.z+=lateral*Math.sin(p.heading*rad);
  return p;
}
// Shelter offsets from the bus door, fitted to the full pavement on each
// side of the road. Boarding, alighting and the map share these positions.
const shelterShift=[
  [[2.25,1],[3,5.5],[0,5.5],[-1.75,5.25],[-2.5,-.25],[0,0]],
  [[-1.5,-4.75],[10.25,-6],[1,-5.5],[1.75,-5.25],[2.5,.25],[0,.25]]
];
const busStops=[1,-1].flatMap(sign=>busMark.map((distance,i)=>{
  const p=onRoad(distance,sign),a=p.heading*rad;
  const [dx,dz]=shelterShift[sign>0?0:1][i];
  return {kind:"bus",id:cityLines.scenic[i],name:busNames[i],sign,heading:p.heading,
    x:p.x+Math.cos(a)*3.05+Math.sin(a)*3.49+dx,z:p.z+Math.sin(a)*3.05-Math.cos(a)*3.49+dz};
}));
export const transitStops=[...subway,...busStops];
export const stopFor=(id,sign)=>transitStops.find(p=>p.id===id&&(p.kind==="metro"||p.sign===sign));
export const stopName=id=>transitStops.find(p=>p.id===id)?.name;
export const linesAt=id=>Object.keys(cityLines).filter(k=>cityLines[k].includes(id));
export function nearbyStop(p,kind){
  let nearest=null,best=kind==="metro"?11.5:5.25;
  if(kind==="metro"){
    // Hundreds of exits, but only the local cells are needed each frame.
    const left=Math.floor((p.x-best)/64),right=Math.floor((p.x+best)/64);
    const top=Math.floor((p.z-best)/64),bottom=Math.floor((p.z+best)/64);
    for(let i=left;i<=right;i++)for(let j=top;j<=bottom;j++){
      const group=gates.get(i*2048+j);
      if(group)for(const q of group){
        const d=dist(p,q);if(d<best){best=d;nearest=q;}
      }
    }
    return nearest;
  }
  for(const q of busStops){
    if(!cityLines.scenic[cityLines.scenic.indexOf(q.id)+q.sign])continue;
    const d=dist(p,q);if(d<best){best=d;nearest=q;}
  }
  return nearest;
}
export function destinations(q){
  return linesAt(q.id).flatMap(line=>{
    const ids=cityLines[line],from=ids.indexOf(q.id);
    return ids.filter((id,i)=>id!==q.id&&(!q.sign||q.sign*(i-from)>0)).map(to=>({kind:q.kind,line,from:q.id,to}));
  });
}

// Every journey uses the same time at the same stop. Only the operator's
// view of the bus fleet and a rider's position need different coordinates.
export const interval=26500,dwell=10500;
const routes=new Map();
// Spend additional time in tight road bends instead of snapping the chassis
// to a new heading at constant speed. A pair of opposing services uses the
// same distance-to-time profile in reverse.
function travelProfile(start,end,bus){
  const length=Math.abs(end-start),count=bus?Math.ceil(length/2):1,weights=[0];
  for(let i=1;i<=count;i++){
    const x=start+(end-start)*(i-.5)/count;
    const turn=bus?Math.abs((road.pose(x+10,1).heading-road.pose(x-10,1).heading+540)%360-180):0;
    weights.push(weights[i-1]+length/count*(1+Math.min(2.7,turn/30)));
  }
  const total=weights[count];
  return {run:total/(bus?17:29)*1000+3900,position(u){
    let lo=0,hi=count;
    const at=u*total;
    while(hi-lo>1){const mid=(lo+hi)>>1;if(weights[mid]<=at)lo=mid;else hi=mid;}
    const t=(at-weights[lo])/(weights[hi]-weights[lo]);
    return start+(end-start)*(lo+t)/count;
  }};
}
function schedule(line,sign){
  const key=line+sign;
  if(routes.has(key))return routes.get(key);
  const bus=line==="scenic",ids=[...cityLines[line]];
  const path=bus?road:curve(ids.map(id=>metroCentres[id]));
  const marks=[...(bus?busMark:path.d)];
  if(sign<0){ids.reverse();marks.reverse();}
  const arrivals=[0],runs=[];
  for(let i=1;i<marks.length;i++){
    const profile=travelProfile(marks[i-1],marks[i],bus);
    runs.push(profile);
    arrivals.push(Math.round(arrivals[i-1]+dwell+profile.run));
  }
  function at(ms){
    let i=0;while(i+1<ids.length&&arrivals[i+1]<=ms)i++;
    const elapsed=ms-arrivals[i],standing=elapsed<dwell||i===ids.length-1;
    const run=standing?1:arrivals[i+1]-arrivals[i]-dwell,progress=standing?0:clamp((elapsed-dwell)/run);
    const ramp=Math.min(.28,3900/run);
    const eased=progress<ramp?progress**2/(2*ramp):progress>1-ramp?
      1-ramp-(1-progress)**2/(2*ramp):progress-ramp/2;
    const distance=standing?marks[i]:runs[i].position(eased/(1-ramp));
    const p=bus?onRoad(distance,sign):path.pose(distance,sign);
    const closest=!standing&&Math.abs(distance-marks[i+1])<Math.abs(distance-marks[i])?i+1:i;
    return {...p,sign,distance,elapsed,standing,current:ids[i],next:ids[i+1],
      platform:ids[closest],platformZ:sign*(distance-marks[closest]),
      remaining:standing?dwell-elapsed:arrivals[i+1]-ms};
  }
  const s={at,ids,arrivals,total:arrivals.at(-1)+dwell};
  routes.set(key,s);return s;
}
function service(r){
  const ids=cityLines[r.line];
  return schedule(r.line,ids.indexOf(r.to)>ids.indexOf(r.from)?1:-1);
}
export function cityWindow(option,now){
  const s=service(option),offset=s.arrivals[s.ids.indexOf(option.from)];
  const age=((now-offset)%interval+interval)%interval;
  const open=age>=700&&age<dwell-920;
  return {age,open,start:now-age,epoch:Math.round(now-age-offset),
    seconds:Math.ceil((open?dwell-920-age:age<700?700-age:interval+700-age)/1000)};
}
export function nextTrip(option,now){
  const s=service(option),offset=s.arrivals[s.ids.indexOf(option.from)];
  const start=offset+interval*Math.ceil((now-offset-dwell+920)/interval);
  return {...option,start};
}
export function cityPose(r,time){
  if(!validCityTrip(r)||!Number.isFinite(r.start))return null;
  const s=service(r),end=s.arrivals[s.ids.indexOf(r.to)],start=s.arrivals[s.ids.indexOf(r.from)];
  const ms=start+(time-r.start),bus=r.kind==="bus";
  const q=s.at(Math.min(ms,end+dwell-1)),a=q.heading*rad;
  const waiting=time<r.start;
  const h=bus?grade(q.x,q.z)+.725:r.line==="green"?-56:-32;
  const boarding=r.cabin?1:clamp((time-r.start-590)/1040);
  const side=bus?0:3.2*(1-boarding*boarding*(3-2*boarding));
  const p=side?{x:q.x+side*Math.cos(a),z:q.z+side*Math.sin(a)}:q;
  const done=ms>=end+1750;
  return {...q,...daeguPoint(p),h,side,ended:ms>=end+dwell,heading:side?(q.heading+360-90*side/3.2)%360:q.heading,
    vehicleHeading:q.heading,waiting,done,seconds:Math.max(0,Math.ceil((waiting?r.start-time:q.remaining)/1000))};
}
const slots=Math.ceil(schedule("scenic",1).total/interval);
export const fleetCount=slots*2;
export function cityBusAt(index,time){
  const route=schedule("scenic",index%2===0?1:-1);
  const period=slots*interval;
  const ms=((time-Math.floor(index/2)*interval)%period+period)%period;
  if(ms>=route.total)return null;
  const q=route.at(ms);
  return {x:q.x,y:q.z,heading:q.heading,traveling:!q.standing,elapsed:q.elapsed,remaining:q.remaining,
    stopId:q.standing?q.current:null,nextStopId:q.next??null};
}
