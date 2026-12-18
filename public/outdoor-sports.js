import {gyeongjuPoint,localGyeongju} from "./region-coordinates.js";

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const rink={x:568.6,y:239,rx:23,ry:30};
export const rinkGate={x:rink.x,y:rink.y-rink.ry};
export const hillLength=268;
export const gates=[34,69,102,143,189,232],gateHalfWidth=1.45;
export const gateSide=i=>i%2?.8:-.8;
export const hillCenterZ=540;
const lugeTurns=[[0,-6],[9,-6],[30,-23],[46,-4],[66,-19],[81,-8],[99,-24],
 [120,-3],[143,-22],[163,-6],[177,-19],[194,-8],[214,-24],[236,-4],[254,-13],[266,-5],[hillLength,-5]];
export const laneHalfWidth=kind=>kind==="sled"?3.8:2.85;
// Lateral distances use the same hill cross-sections as the terrain mesh.
export function hillLane(kind,s){
 if(kind==="sled")return 9;
 const i=lugeTurns.findIndex(([end])=>end>=s);
 if(i<1)return lugeTurns[i===0?0:lugeTurns.length-1][1];
 const [start,a]=lugeTurns[i-1],[end,b]=lugeTurns[i];
 const u=(s-start)/(end-start);
 return a+(b-a)*(.5-.5*Math.cos(Math.PI*u));
}
function bend(s){return (hillLane("luge",s+.05)-hillLane("luge",s-.05))/.1;}
export const crossScale=(kind,s)=>kind==="sled"?1:Math.hypot(1,bend(s));
export function hillPoint(s,side=0){return gyeongjuPoint({x:1120-s,z:hillCenterZ+side});}
export function hillCoords(p){
 const q=localGyeongju(p),s=1120-q.x;
 return {s,side:q.z-hillCenterZ};
}
const hillTop=s=>73*(1-clamp(s/hillLength,0,1))**1.85;
// Transport validation only. Allow the energy available from the descent, with
// room for lateral motion and the spacing between network samples.
export function hillVelocityAllowance(p,kind){
 const {s,side}=hillCoords(p);
 if(s<0||s>hillLength)return 0;
 const inside=k=>Math.abs(side-hillLane(k,s))<=laneHalfWidth(k)*crossScale(k,s)+.15;
 if(kind==null){kind=inside("sled")?"sled":"luge";}
 if((kind!=="luge"&&kind!=="sled")||!inside(kind))return 0;
 const drop=hillTop(0)-hillTop(s);
 return 8+1.6*Math.sqrt(2*(15*drop+3*s));
}
export function hillHeight(s,side){
 if(s< -52||s>hillLength||Math.abs(side)>=51)return 0;
 const shoulder=clamp((51-Math.abs(side))/20,0,1),back=clamp(1+s/52,0,1);
 return hillTop(Math.max(0,s))*shoulder*shoulder*(3-2*shoulder)*back*back*(3-2*back);
}
export function sportFloor(p){
 if(p.x<30825||p.x>31175||p.y<22470||p.y>22620)return 0;
 const {s,side}=hillCoords(p);return hillHeight(s,side);
}
export const onRink=(p,margin=0)=>((p.x-rink.x)/(rink.rx+margin))**2+((p.y-rink.y)/(rink.ry+margin))**2<=1;
export const hillStart=hillPoint(0,1),hillFinish=hillPoint(hillLength,1);
export function canRent(kind,p){
 if(kind==="skate")return onRink(p,2.5);
 return (kind==="luge"||kind==="sled")&&Math.hypot(p.x-hillStart.x,p.y-hillStart.y)<14;
}
const heading=(dx,dy)=>(Math.atan2(dx,-dy)*180/Math.PI+360)%360;
const eventLength={spin:1150,hop:780,fall:1500};
export function iceEvent(p,time){
 const age=time-p.sportAt,duration=eventLength[p.sportMove];
 return p.sport==="skate"&&age>=0&&age<duration?{kind:p.sportMove,t:age/duration}:null;
}
export function createSportRide(kind){
 return {kind,s:0,lateral:0,drift:0,steer:0,speed:0,vx:0,vy:0,contact:false,gate:0,hits:0,elapsed:0,peakSpeed:0};
}
export function iceTrick(ride,p,kind,time){
 if(!ride||ride.kind!=="skate"||!["spin","hop"].includes(kind)||iceEvent(p,time))return false;
 p.sportMove=kind;p.sportAt=time;return true;
}
export function advanceSkater(r,p,dt,input,time,track=rink){
 const wheels=track!==rink;
 const length=Math.hypot(input.x,input.y),scale=Math.max(1,length),event=iceEvent(p,time);
 const speed=Math.hypot(r.vx,r.vy),grip=event?.kind==="fall"?0:event?.kind==="hop"?.18:1;
 const opposition=speed>0&&length>0?-(r.vx*input.x+r.vy*input.y)/(speed*length):0;
 if(!event&&speed>6.1&&opposition>.86&&length>.6){
  p.sportMove="fall";p.sportAt=time;
 }
 p.sportPush=length>.12&&!iceEvent(p,time);
 const fallen=iceEvent(p,time)?.kind==="fall",drag=Math.exp(-dt*(fallen?2.5:wheels?(length?.47:.36):length?.42:.20));
 // Wheel frames roll easily along the direction of travel and resist skidding sideways.
 if(wheels&&length>.12&&grip===1){
  const slip=(r.vx*input.y-r.vy*input.x)/length*(1-Math.exp(-dt*3.75));
  r.vx-=slip*input.y/length;r.vy+=slip*input.x/length;
 }
 r.vx=r.vx*drag+(fallen?0:input.x/scale*6*grip*dt);
 r.vy=r.vy*drag+(fallen?0:input.y/scale*6*grip*dt);
 const limit=Math.max(1,Math.hypot(r.vx,r.vy)/8.4);r.vx/=limit;r.vy/=limit;
 if(!length&&Math.hypot(r.vx,r.vy)<.1)r.vx=r.vy=0;
 let x=p.x+r.vx*dt,y=p.y+r.vy*dt;
 const rx=track.rx-.48,ry=track.ry-.48,edge=Math.hypot((x-track.x)/rx,(y-track.y)/ry);
 if(edge>1){
  x=track.x+(x-track.x)/edge;y=track.y+(y-track.y)/edge;
  const nx=(x-track.x)/rx**2,ny=(y-track.y)/ry**2,n=Math.hypot(nx,ny);
  const hit=(r.vx*nx+r.vy*ny)/n;
  if(hit>0){r.vx-=1.14*hit*nx/n;r.vy-=1.14*hit*ny/n;}
  if(hit>4.7&&!fallen){p.sportMove="fall";p.sportAt=time;}
 }
 p.x=x;p.y=y;r.speed=Math.hypot(r.vx,r.vy);
 if(r.speed>.35)p.heading=heading(r.vx,r.vy);
}
export function advanceHill(r,p,dt,input){
 const grade=(hillTop(r.s)-hillTop(r.s+.1))/.1;
 r.elapsed+=dt;
 // Ramp keyboard presses into a carve and retain the full analogue stick range.
 r.steer+=(clamp(input.x,-1,1)-r.steer)*(-Math.expm1(-5*dt));
 const steering=r.steer*r.steer;
 if(r.kind==="sled"){
  const runout=clamp((r.s-202)/(hillLength-202),0,1);
  const resistance=.00085+.014*steering+.115*runout*runout;
  const acceleration=15*grade+.55-resistance*r.speed*r.speed;
  r.speed=Math.max(0,r.speed+acceleration*dt);
  const angle=-.26*r.steer,limit=laneHalfWidth("sled")-.34;
  const across=r.speed*Math.sin(angle),next=r.lateral+across*dt;
  r.lateral=clamp(next,-limit,limit);
  const atEdge=next!==r.lateral;
  r.drift=atEdge?0:across;
  const forward=atEdge?r.speed:r.speed*Math.cos(angle);
  r.s=Math.min(hillLength,r.s+forward*dt);
  Object.assign(p,hillPoint(r.s,hillLane("sled",r.s)+r.lateral));
  p.heading=heading(-Math.cos(angle),Math.sin(angle));
  r.peakSpeed=Math.max(r.peakSpeed,r.speed);
  return r.s>=hillLength;
 }
 const braking=clamp(input.y,0,1),oldSlope=bend(r.s),oldScale=Math.hypot(1,oldSlope);
 // Change in track heading per metre. A fast entry sheds more speed in a tight corner.
 const curvature=Math.abs(Math.atan(bend(r.s+.5))-Math.atan(bend(r.s-.5)))/oldScale;
 const resistance=.00085+.17*curvature+.013*steering;
 const acceleration=12*grade/oldScale+.85-resistance*r.speed*r.speed-braking*8;
 r.speed=Math.max(0,r.speed+acceleration*dt);
 r.s=Math.min(hillLength,r.s+r.speed*dt/oldScale);
 const slope=bend(r.s),scale=Math.hypot(1,slope);
 // Carry the cart outwards through each bend; the driver can countersteer or brake.
 r.drift=(r.drift-(slope-oldSlope)*r.speed/scale)*Math.exp(-dt*1.9)-r.steer*Math.min(13,2*r.speed)*dt;
 r.lateral+=r.drift*dt;
 const limit=(laneHalfWidth("luge")-.38)*scale,hit=Math.abs(r.lateral)>=limit;
 if(hit){
  r.lateral=clamp(r.lateral,-limit,limit);
  if(!r.contact)r.speed*=1-Math.min(.52,Math.abs(r.drift)*.13);
  if(r.drift*r.lateral>0)r.drift=0;
 }
 // Keep one continuous scrape from counting as a fresh crash every few frames.
 r.contact=hit||(r.contact&&Math.abs(r.lateral)>limit-.12);
 if(r.contact)r.speed*=Math.exp(-dt*.4);
 while(r.gate<gates.length&&r.s>=gates[r.gate]){
  if(Math.abs(r.lateral/crossScale("luge",gates[r.gate])-gateSide(r.gate))<=gateHalfWidth)r.hits++;
  r.gate++;
 }
 Object.assign(p,hillPoint(r.s,hillLane("luge",r.s)+r.lateral));
 p.heading=heading(-1,slope+scale*r.drift/Math.max(1,r.speed));
 return r.s>=hillLength;
}
