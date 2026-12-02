// Track knots are in metres in each tower's local frame. Time keys use seconds since dispatch.
const turn=2*Math.PI;
export const radius=u=>9.1-7.1*u,hubHeight=u=>radius(u)+1.55+2.9*(1-u);
export const coneZ=u=>-5+18*u;
export function onCone(u,angle,inset=0){
  const r=radius(u)-inset;
  return [r*Math.sin(angle),hubHeight(u)-r*Math.cos(angle),coneZ(u)];
}
export const coneAngle=u=>1.19*Math.pow(1-u,.85)*Math.cos(turn*2.05*u+.11);
const conePoint=u=>onCone(u,coneAngle(u),.41);
const entry=[[12.2,17.16,-12.75],[9.6,17.02,-12.65],[6.25,16.6,-12.1],
  [3.05,15.35,-13.55],[2.68,13.7,-16.4],[4.95,11.98,-18.05],[7.8,10.55,-16.4],
  [8.75,9.94,-12.5],[8.34,9.65,-8.15]];
const funnelKnots=[...entry];for(let i=0;i<=36;i++)funnelKnots.push(conePoint(i/36));
export const outletIndex=funnelKnots.length-1;
funnelKnots.push([0,1.58,14.9],[.09,.81,16.8],[.35,.48,19.1],[.54,.49,23.0]);
export const funnelEntry=entry.length;
const twistKnots=[[8,14.5,-9.2],[8,14.48,-6],[8.4,14.14,-3.1],[10.7,13.55,.75],
    [11.4,12.74,4.65],[9.5,12,7.7],[6,11.35,8.8],[2.4,10.65,7.2],[.55,10,4.0],
    [.35,9.45,.5],[-1.15,8.82,-3.25],[-4.6,8.15,-5.75],[-8.8,7.38,-5.1],
    [-10.65,6.65,-1.1],[-10.0,5.89,2.95],[-7.55,5.28,6.7],[-4.1,4.62,7.95],
    [-.58,3.75,7.1],[1.55,3.03,4.87],[3.46,2.2,4.58],[4.6,1.52,6.65],
    [4.6,.86,9.15],[4.6,.48,12.65],[4.6,.48,17.82]];
function tripleKnots(lane){
  const x=(lane-1)*3.18;
  if(lane===0)return [[x,12.85,-11.7],[x,12.78,-9.5],[x,12.53,-8.1],[x,11.78,-7.3],
    [x,7.1,-5.2],[x,2.4,-2.5],[x,1.34,0],[x,.91,4.0],[x,.78,8.9],[x,.49,12.8],[x,.49,16.1]];
  else if(lane===1)return [[x,12.85,-11.7],[x,12.8,-9.5],[x,11.92,-7.35],[x,10.93,-5.5],
    [x,10.68,-3.8],[x,10.16,-2.2],[x,6,0],[x,2.15,2.15],[x,1.05,5],[x,.75,9.0],[x,.48,12.95],[x,.49,16.05]];
  return [[x,12.85,-11.7],[x+.05,12.77,-9.6],[x+.88,12.03,-7.5],[x+2.35,10.7,-5.4],
    [x+3.75,9.3,-3.0],[x+4.16,7.9,-.65],[x+3.25,6.6,1.25],[x+1.23,5.4,1.85],
    [x-.19,4.5,3.6],[x-.44,3.09,5.59],[x-.16,1.76,7.35],[x,.80,9.28],[x,.48,13.0],[x,.49,16.05]];
}
export const slideTracks={"beach-x":[funnelKnots],"beach-twist":[twistKnots],"beach-triple":[0,1,2].map(tripleKnots)};
const twistDelay=2.45;
const xTimes=[[.8,0],[2.85,2],[4.15,7],[5.25,8],[5.7,funnelEntry],
 [6.22,10],[6.75,13.2],[7.4,15.6],[8.2,17.5],[8.65,19],[9.2,22],[9.8,24.5],[10.6,26],
 [11.2,27.5],[11.85,30.5],[12.7,33.7],[13.55,35],[14.35,37.4],[16.1,outletIndex],[17.4,47.9],[20.2,49]];
const twistTimes=[[.8,0],[2.35,2],[4.15,6],[5.85,9],[7.35,12],[8.95,15.7],[10.6,18.6],[11.55,20],[12.35,21.55],[14.85,23]];
const tripleTimes=[
 [[.75,0],[2.45,1],[3.35,2.7],[4.1,4.8],[4.55,5.85],[5.4,7.25],[6.50,8.5],[9.4,10]],
 [[.75,0],[2.25,1],[3.1,3],[4.15,4.8],[4.65,5.7],[5.45,7.7],[6.85,9.5],[10,11]],
 [[.75,0],[1.98,1],[3.05,3],[3.95,5],[4.64,7.5],[5.55,10.2],[6.65,11.5],[10.4,13]]
];
const twistFront=twistTimes.map(([t,k],i)=>[t,i===0?.9:k]);
const twistRear=twistTimes.map(([t,k],i)=>[t,i===twistTimes.length-1?22.4:k]);
const routes={"beach-x":[xTimes],"beach-twist":[twistFront,twistRear],"beach-triple":tripleTimes};
function schedule(id,seat){return routes[id][seat]??routes[id][0];}
function offset(id,seat){return id==="beach-twist"?seat*twistDelay:0;}
export function slideSplashTime(id,seat=0){return schedule(id,seat).at(-2)[0]+offset(id,seat);}
export function slideArrivalTime(id,seat=0){return schedule(id,seat).at(-1)[0]+offset(id,seat);}
export function slideDuration(id){
 // Keep the last tube at the end of its runout long enough to see the landing.
 return Math.ceil(Math.max(...routes[id].map((_,seat)=>slideArrivalTime(id,seat)))+2);
}
export function slidePhase(id,t,seat=0){
 const keys=schedule(id,seat),age=t-offset(id,seat);
 if(t<0)return "출발 대기";
 if(age<keys[0][0])return id==="beach-triple"?"레인 출발":"튜브 출발";
 if(age>=keys.at(-1)[0])return "하차장";
 if(t>=slideSplashTime(id,seat))return "착수";
 if(id==="beach-x")return age<5.7?"급강하":age<16.1?"깔때기 벽 왕복":"출구 수로";
 if(id==="beach-twist")return age<11.55?"터널 활주":"출구 수로";
 return "슬라이드 활주";
}
function progress(keys,time){
  if(time<=keys[0][0])return keys[0][1];
  const last=keys.length-1;
  if(time>=keys[last][0])return keys[last][1];
  const slope=i=>(keys[i+1][1]-keys[i][1])/(keys[i+1][0]-keys[i][0]);
  const tangent=i=>{
    if(i===0||i===last)return 0;
    const a=slope(i-1),b=slope(i);return a*b>0?2*a*b/(a+b):0;
  };
  const j=keys.findIndex(([end])=>end>=time),i=j-1;
  const [t0,v0]=keys[i],[t1,v1]=keys[j],dt=t1-t0,s=(time-t0)/dt,h=1-s;
  return h*h*(1+2*s)*v0+s*h*h*dt*tangent(i)+s*s*(1+2*h)*v1-s*s*h*dt*tangent(j);
}
const distances={};
for(const [id,lanes] of Object.entries(slideTracks)){
 distances[id]=lanes.map(points=>{
  const metres=[0];
  for(let i=1;i<points.length;i++){
   const [x,y,z]=points[i],a=points[i-1];
   metres.push(metres[i-1]+Math.hypot(x-a[0],y-a[1],z-a[2]));
  }
  return metres;
 });
}
function knotAt(id,t,seat){return progress(schedule(id,seat),t-offset(id,seat));}
export function slideProgress(id,t,seat=0){
 const track=slideTracks[id][seat]??slideTracks[id][0];
 return knotAt(id,t,seat)/(track.length-1);
}
// Drive sound and field of view from distance travelled along the same knots as the raft.
export function slideSpeed(id,t,seat=0){
 const metres=distances[id][seat]??distances[id][0];
 function distance(time){
  const k=knotAt(id,time,seat),i=Math.min(metres.length-2,Math.floor(k));
  return metres[i]+(metres[i+1]-metres[i])*(k-i);
 }
 return (distance(t+.025)-distance(t-.025))/.05;
}
