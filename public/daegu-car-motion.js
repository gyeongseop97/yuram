import {lotAt} from "./daegu-city-parks.js";
import {forecourtAt} from "./daegu-fuel-access.js";
import {mountainAt,mountainFits,mountainZone,passTunnel} from "./palgong.js";
import {createDaeguRoadClearance} from "./daegu-road-clearance.js";
import {roads,daeguWalkable} from "./daegu-layout.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {roadHeight} from "./daegu-overpass.js";
import {pavementRise} from "./daegu-sidewalk.js";
import {obstacleBox,obstacleAt,smash} from "./daegu-obstacles.js";
import {seongdang} from "./daegu-duryu.js";
import {parkCoords} from "./daegu-pools.js";
import {river} from "./daegu-water.js";
import {clearLanding} from "./daegu-pedestrians.js";
import {contact,impulse,bump,velocity} from "./daegu-contact.js";
import {venueFloor} from "./daegu-venue.js";
import {insideChurch} from "./daegu-cathedral.js";
import {cafeInside} from "./daegu-river-cafe.js";
import {carSpec,carRentals,apronContains,gearFor,engineRpm} from "./daegu-car.js";

const rad=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const outdoor=p=>venueFloor(p)<0&&!insideChurch(p)&&!cafeInside(p)&&daeguWalkable(p);
const bin=n=>Math.floor(n/40),key=(u,v)=>u*4096+v;
let lanes;
// Build once, only when somebody actually starts driving. The road network
// used to paint the ground also defines the shoulders and drivable bridges.
function streetIndex(){
  const index=new Map();
  for(const r of roads){
    if(r.kind!=="street"&&r.kind!=="alley")continue;
    const radius=r.width*.5+.72;
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],b=r.points[i],dx=b.x-a.x,dz=b.z-a.z,d2=dx*dx+dz*dz;
      if(d2<.001)continue;
      const link={a,dx,dz,d2,radius},pad=radius+7;
      for(let u=bin(Math.min(a.x,b.x)-pad);u<=bin(Math.max(a.x,b.x)+pad);u++){
        for(let v=bin(Math.min(a.z,b.z)-pad);v<=bin(Math.max(a.z,b.z)+pad);v++){
          const k=key(u,v);
          if(!index.has(k))index.set(k,[]);
          index.get(k).push(link);
        }
      }
    }
  }
  return index;
}
// Roads describe grip, not an invisible fence. Transition continuously
// across the pavement and shoulder into loose ground.
function roughness(x,z){
  if(mountainZone(x,z)||lotAt(x,z)||forecourtAt(x,z,roads))return 0;
  lanes??=streetIndex();
  const links=lanes.get(key(bin(x),bin(z)));
  let gap=7;
  if(links)for(const {a,dx,dz,d2,radius} of links){
    const u=x-a.x,v=z-a.z,t=clamp((u*dx+v*dz)/d2,0,1);
    const d2edge=(u-dx*t)**2+(v-dz*t)**2;
    if(d2edge<=radius*radius)return 0;
    if(d2edge<(gap+radius)**2)gap=Math.sqrt(d2edge)-radius;
  }
  for(const l of carRentals){
    const d2=(x-l.x)**2+(z-l.z)**2;
    if(d2<5.3**2||apronContains(l,x,z))return 0;
    if(d2<(gap+5.3)**2)gap=Math.sqrt(d2)-5.3;
  }
  return gap/7;
}
// Pedestrians can walk on the pond boardwalk or between pool basins. The
// whole outdoor deck is closed to cars, including the changing areas.
function safePatch(x,z,unsealed){
  // Park on the forecourt. The sloping pedestrian lawn is above road level.
  if(x< -11458&&((x+11510)/49)**2+((z-3338.6)/62)**2<1)return false;
  if(x< -2600&&z>1550&&z<3240){
    if(seongdang.has(x,z))return false;
    const {u,v}=parkCoords(x,z);
    if(u>=-58&&u<=60&&Math.abs(v)<=30)return false;
  }
  if(unsealed&&river.has(x,z))return false;
  return outdoor({x,z});
}
function drivableSlope(x,z,c,s,w,d){
  const front=surfaceAt(x+s*d,z-c*d),back=surfaceAt(x-s*d,z+c*d);
  const left=surfaceAt(x-c*w,z-s*w),right=surfaceAt(x+c*w,z+s*w);
  return Math.abs(front-back)<d*.8&&Math.abs(left-right)<w*.7&&
    Math.abs(front+back-left-right)<1.05;
}
// The kerb is part of the ground, never a second traffic level. Decks
// above that ground retain their own asphalt and guardrail heights.
export function drivingHeight(x,z,hintY,road){
  if(mountainZone(x,z))return mountainAt(x,z)?.h??0;
  const y=roadHeight(x,z,hintY,road),rise=pavementRise(x,z,y);
  return rise>0?Math.max(y,surfaceAt(x,z,y)+rise):y;
}
// An elevated road can pass over a river, a building footprint or another
// road. Only test objects on the vehicle's own level. At the outside edge
// of a deck the next sample would drop to ground level in a single step.
export function onOverpass(x,z,h){
  if(!Number.isFinite(h))return false;
  const rise=h-surfaceAt(x,z,h);
  return rise>.12&&rise>pavementRise(x,z,h)+.02;
}
// A surface road and a covered underpass may occupy the same map pixel.
// Gate the expensive height probe on the (small) subset of covered streets.
let bores;
const covered={accept:()=>true};
export function inDrivingTunnel(x,z,h){
  if(mountainZone(x,z)){
    const r=mountainAt(x,z);
    return !!(r&&!r.p.spur&&r.d<=r.width&&passTunnel(r.s));
  }
  bores??=createDaeguRoadClearance(roads.filter(r=>r.tunnel));
  return !bores.isClear(x,z,0,covered)&&!onOverpass(x,z,h);
}
function deckFits(x,z,h){
  return Math.abs(roadHeight(x,z,h)-h)<1;
}
export function carFits({x,z,heading,model,h,spec=carSpec(model)},blocked,level=Number.isFinite(h)?drivingHeight(x,z,h):null){
  const c=Math.cos(heading*rad),s=Math.sin(heading*rad);
  const w=spec.width*.5,d=spec.length*.5-.04;
  // Test the entire bumper and both sides against thin rails and trunks.
  // The terrain probes below are too widely spaced to catch a narrow post.
  const obstacle=obstacleBox(x,z,heading,w,spec.length*.5,level??surfaceAt(x,z));
  if(obstacle){
    if(blocked)Object.assign(blocked,obstacle);
    return false;
  }
  if(mountainZone(x,z))return mountainFits(x,z,heading,w,d,blocked);
  // Steering and sideswipe probes carry the previous position's height.
  // Descending a slope is not evidence of a deck at the new position.
  const elevated=onOverpass(x,z,level),unsealed=!elevated&&roughness(x,z)>0;
  for(let j=-3;j<=3;j++){
    const v=j*d/3;
    for(let i=-1;i<=1;i++){
      const u=w*i,px=x+c*u+s*v,pz=z+s*u-c*v;
      if(elevated?!deckFits(px,pz,level):!safePatch(px,pz,unsealed)){
        if(blocked){blocked.x=px;blocked.z=pz;blocked.deck=elevated?level:null;}
        return false;
      }
    }
  }
  return !unsealed||drivableSlope(x,z,c,s,w,d);
}
export function carExit({x,z,heading,h},seat=0){
  if(onOverpass(x,z,h))return null;
  const c=Math.cos(heading*rad),s=Math.sin(heading*rad);
  const side=seat%2?1:-1,zSeat=seat>1?-1.12:.14;
  for(const [u,v] of [[side*1.58,zSeat],[-side*1.58,zSeat],[side*1.52,-1.45],[-side*1.52,-1.45],[0,-2.91],[0,2.91]]){
    const p={x:x+c*u+s*v,z:z+s*u-c*v};
    const mid={x:(x+p.x)*.5,z:(z+p.z)*.5};
    if(!clearLanding(p,h)||!outdoor(p)||!outdoor(mid)||obstacleAt(p.x,p.z,.3,drivingHeight(p.x,p.z,h)))continue;
    // A thin rail can lie between the door and a clear landing spot.
    const angle=heading+Math.atan2(u,v)/rad;
    if(!obstacleBox(mid.x,mid.z,angle,.22,Math.hypot(u,v)*.5,drivingHeight(mid.x,mid.z,h)))return p;
  }
  return null;
}
const approach=(n,target,amount)=>n+clamp(target-n,-amount,amount);
// Keep the steering rack inside the shared ±.61 rad envelope. A firm
// command uses a tighter turn circle at street speeds. At highway speeds
// build the extra lock only on sustained input, so taps still change lanes.
function steerCar(car,spec,dt,input,speed,grip){
  const turn=clamp(input,-1,1),dir=Math.sign(turn);
  const firm=clamp((Math.abs(turn)-.35)/.61,0,1);
  const fast=clamp((speed-10)/10,0,1);
  const hold=car.turnHold||0;
  car.turnHold=approach(hold*dir>0?hold:0,dir*firm,dt*5.8);
  const assist=firm*(1-fast+fast*Math.abs(car.turnHold));
  const v2=speed*speed/grip;
  const normal=Math.atan2(.68*spec.axle,.996*spec.axle+.073*v2);
  // Blend the parking turning radius and lateral acceleration limit
  // continuously. Sport tyres have more bite, loose ground still slips.
  // Give a committed turn more bite through city speeds, then blend
  // back to motorway grip. Keep fine stick corrections proportional.
  const city=clamp((32-speed)/10,0,1);
  const radius=Math.hypot(spec.axle/.695,v2/((1.62+.46*city)*Math.min(spec.brake,12.04)));
  const lock=Math.atan2(spec.axle,radius);
  const target=turn*(normal+assist*(lock-normal));
  const sensitivity=car.tuning===1?1.34:car.tuning===2?.73:1;
  const response=(!turn?27:turn*car.steer<0?32:16+7*city+3*assist)*sensitivity;
  car.steer+=(target-car.steer)*(1-Math.exp(-dt*response));
}
// Body yaw and travel direction separate when the rear tyres lose grip.
// Resolve the existing velocity in the rolling frame before applying forces,
// then back into the chassis frame for contact, passengers and networking.
// A rotation never adds energy or discards a previous sideswipe.
function rotateVelocity(car,angle){
  const c=Math.cos(angle),s=Math.sin(angle),v=car.speed,side=car.slide||0;
  car.speed=v*c-side*s;
  car.slide=v*s+side*c;
}
export function endDrift(car){
  car.slipAngle=car.drift=0;
}
function slipStep(car,spec,dt,input,held,brake,rough){
  const angle=car.slipAngle||0;
  if(!held&&!angle)return 0;
  const speed=car.speed,turn=clamp(input,-1,1);
  // A straight line, a parking manoeuvre or reversing must never kick
  // the tail out. Require actual steering, including on countersteer.
  const rolling=clamp((speed-4)/4,0,1);
  const lock=clamp((Math.abs(turn)-.12)/.88,0,1);
  const tire=spec.driftAngle;
  const target=held&&!brake&&!car.braking&&!car.hit&&car.steer*turn>0?
    Math.sign(turn)*tire*rolling*lock*(1.13+.025*rough):0;
  const reversing=angle*turn<0;
  // Let the rear step out, then progressively hook up as the angle
  // falls. Wet tyres recover later. Countersteer still catches a slide.
  const load=Math.min(1,Math.abs(angle)/tire),wet=car.wet||0;
  const recovery=(11.8-5.1*load)*(1-.19*wet);
  const rate=car.braking?16:reversing?13.5:!target?recovery:10.6-.7*load;
  let next=angle+(target-angle)*(1-Math.exp(-dt*rate));
  if(Math.abs(next)<.002||speed<.6)next=0;
  car.slipAngle=next;
  car.drift=clamp(Math.abs(next)/tire*Math.min(1,Math.max(0,speed/8)),0,1);
  return next;
}
// During a powerslide the nose and the *path* both turn. Steering alone
// is limited by the ordinary tyre model, which straightens the path at
// speed. Blend in a tighter arcade arc as the rear actually breaks loose.
// Bound the yaw rate as well as the turning radius. No pivot at rest,
// and no extra steering into the old turn when catching a slide.
function driftArc(car,spec,turn,angle,rough,distance,dt,arc){
  if(car.braking||turn*angle<=0||car.steer*turn<=0||distance<=0)return arc;
  const speed=distance/dt;
  const lock=clamp((Math.abs(turn)-.12)/.88,0,1);
  const grip=(1-.25*rough)*(1-.16*(car.wet||0));
  const rate=(2.86+3.1*(spec.driftAngle-.427))*grip/Math.hypot(1,Math.max(0,speed-15)/20);
  const pivot=Math.min(distance/(spec.axle*1.28),rate*dt);
  const bite=lock*Math.min(1,Math.abs(angle)/(.9*spec.driftAngle));
  return arc+Math.sign(turn)*bite*Math.max(0,pivot-Math.abs(arc));
}
// Longitudinal and lateral speeds are local to the chassis. Integrate drive
// force, tyre grip, slope, coast drag and service brake independently.
export function pedalStep(car,spec,dt,pedal,turn,brake,grade,rough){
  const pushed=car.pressX||car.pressZ;
  if(pushed)impulse(car,car.pressX*dt,car.pressZ*dt);
  const v=car.speed,speed=Math.abs(v),opposite=v*pedal<0;
  if(brake||!pedal||v*pedal>0)car.shift=0;
  if(opposite)car.shift=.28;
  const waiting=!v&&car.shift>0;
  if(waiting)car.shift=Math.max(0,car.shift-dt);
  car.braking=brake||opposite||waiting;
  car.throttle=car.braking||!pedal?0:approach(car.throttle??0,pedal,dt/(spec.throttleTime??.23));
  const pressure=brake?1:opposite ? .87*Math.abs(pedal) : 0;
  const urgency=clamp((speed-3)/4,0,1);
  const ramp=brake?.075-.04*urgency:.16-.09*urgency;
  car.pressure=pressure?approach(car.pressure||0,pressure,dt/ramp):0;
  const tyre=car.tyres===3?1.045-.135*(car.wet||0):car.tyres===4?.986+.115*(car.wet||0):1;
  // Meltwater and snow share one contact patch; don't multiply both penalties.
  const grip=tyre*(1-.4*rough)*(1-Math.max(.19*(car.wet||0),.38*(car.snow||0))),dir=Math.sign(v)||Math.sign(pedal);
  steerCar(car,spec,dt,turn,speed,grip);
  const load=Math.min(.94,Math.abs(Math.tan(car.steer))*speed*speed/(spec.axle*spec.brake*grip));
  // Longitudinal weight transfer at the contact patches. Rear-drive
  // cars gain traction on exit. High bodies pitch more on the brakes.
  const transfer=clamp((car.loadAccel||0)*(spec.seatY+.05)/(9.81*spec.axle),-.25,.21);
  const available=grip*Math.sqrt(1-load*load)*(1+load*load*transfer*(spec.driftAngle>.51?.19:-.1));
  const old=car.gear,gear=dir<0?1:gearFor(spec,speed*3.6,old,Math.abs(pedal));
  car.gear=gear;
  if(old&&gear>old&&pedal>.25)car.cut=spec.shiftTime;
  car.cut=Math.max(0,(car.cut||0)-dt);
  const rev=engineRpm(spec,speed*3.6,gear)/spec.redline;
  // Torque-converter launch, broad midrange, then a brief unload on upshift.
  // The front motor keeps pulling during the GT's rear gearbox change.
  const band=spec.cylinders&&gear===1?1-.21*Math.max(0,1-rev*1.8)**2:1;
  const cut=car.cut&&spec.shiftTime?Math.sin(Math.PI*car.cut/spec.shiftTime)*(spec.cylinders?.77:.28):0;
  const launch=spec.launch?Math.max(0,1-speed/14)*spec.launch:0;
  const power=dir<0?3.4:Math.min((spec.acceleration+launch)*band,spec.power/Math.max(1,speed));
  // Digital steering reaches full lock even during a brief lane change.
  // Preserve rolling drive without changing brake traction or slide physics.
  const rolling=brake||opposite||car.drift>0?0:1;
  const traction=available+(grip-available)*rolling*.73;
  const drive=Math.abs(car.throttle)*power*traction*(1-cut);
  const drag=.145+spec.drag*speed*speed+rough*(.48+Math.min(9,.021*speed*speed));
  car.driveAccel=dir*Math.max(0,drive-drag);
  // In a coupled pair the pushed wheels roll freely unless the driver
  // applies the brakes. A small throttle input can still move both cars.
  // Regenerative braking fades out near walking pace for gentle parking.
  const regen=(spec.regen??0)*clamp(v/3,0,1);
  const coast=!pedal&&!brake ? (pushed ? .06 : spec.cylinders?.14+.58*rev:.1+regen)+.011*speed : 0;
  // Preserve useful braking while carving a tight bend. Tyre scrub
  // bleeds speed under full lock without penalising straight-line driving.
  const scrub=load*load*Math.min(2.3,speed*.13)*(1-.84*rolling)+(car.drift||0)*Math.min(8,speed*.25);
  // Separate the service brake from the tyre rating used for normal
  // steering. Keep pedal travel for parking and part-pressure stick input.
  // No double-counted brake assist. Full pressure already reaches the
  // vehicle's dry-road limit (about 1.0–1.2 g).
  const bite=brake?1:.94;
  const braking=spec.brake*car.pressure*bite*Math.max(available,.89*grip);
  const force=drive-drag-coast-scrub-braking-dir*grade;
  car.loadAccel=(car.loadAccel||0)+(force-(car.loadAccel||0))*(1-Math.exp(-dt*12));
  const cap=dir<0?Math.max(speed,6):spec.kph/3.6;
  car.speed=!v&&(!drive||waiting)?0:dir*clamp(speed+force*dt,0,cap);
  // Restore lateral traction after the tyres skid from a sideswipe.
  car.slide=approach(car.slide||0,0,dt*grip*((pushed&&!brake ? .85 : 5.7)+Math.abs(car.slide||0)*.73));
  const scale=Math.max(1,Math.hypot(car.speed,car.slide)*3.6/spec.kph);
  car.speed/=scale;car.slide/=scale;
}

// Sample the facade only on contact. Rails and mountain walls already
// provide normals. All normals point from the car into the solid.
function contactNormal(car,hit,v){
  let x=hit.nx||0,z=hit.nz||0;
  if(!x&&!z&&Number.isFinite(hit.x)){
    const open=(x,z)=>hit.deck!=null?deckFits(x,z,hit.deck):safePatch(x,z,true);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,c=Math.cos(a),s=Math.sin(a);
      if(!open(hit.x+c*.5,hit.z+s*.5)){x+=c;z+=s;}
    }
  }
  let len=Math.hypot(x,z);
  if(len<.01){x=v.x;z=v.z;len=Math.hypot(x,z)||1;}
  return {x:x/len,z:z/len};
}
function wallContact(car,hit,time,remaining,others){
  const v=velocity(car),n=contactNormal(car,hit,v);
  const dot=v.x*n.x+v.z*n.z,impact=Math.max(0,dot);
  const tangent=v.z*n.x-v.x*n.z;
  const speed=Math.hypot(v.x,v.z);
  const glancing=Math.abs(tangent)>speed*.32&&Math.abs(tangent)>.15;
  const bounce=Math.min(7,Math.max(0,impact-15)*.23);
  const along=glancing?tangent*Math.max(.56,1-.34*impact/speed-.014):0;
  const away=bounce+Math.max(0,-dot);
  const vx=-n.z*along-n.x*away,vz=n.x*along-n.z*away;
  car.curve=car.turnHold=car.pressure=car.driveAccel=0;
  car.hit=!glancing;
  if(!glancing){car.throttle=0;car.braking=true;}
  bump(car,time,impact);

  // Move off the surface before turning the tyres back into it. Every
  // candidate still has to clear both corners, including at concave joins.
  const dir=car.speed<0?-1:1;
  const ideal=Math.atan2(-n.z*Math.sign(along)*dir,-n.x*Math.sign(along)*dir);
  const angle=ideal-car.heading*rad;
  const yaw=glancing?clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-.105,.105):0;
  const slide=clamp(along*remaining,-.2,.2);
  const gap=glancing?.085:.045;
  const clear=(x,z)=>!others.some(q=>!q.ownVehicle&&Math.abs(q.h-car.h)<2.25&&
    Math.hypot(q.x-x,q.z-z)<(q.spec?.width??1.9)+.18);
  let moved=false;
  for(const [step,push,spin] of [[slide,gap,yaw],[slide,gap,0],[0,gap,0],[0,.018,0]]){
    const x=car.x-n.x*push-n.z*step,z=car.z-n.z*push+n.x*step;
    const heading=(car.heading+spin/rad+360)%360;
    if(!carFits({x,z,heading,model:car.model,h:car.h})||!clear(x,z))continue;
    Object.assign(car,{x,z,heading,h:drivingHeight(x,z,car.h)+.008});
    moved=true;break;
  }
  // A newly streamed wall can overlap a parked car. Only in that case
  // search for the nearest free pose on this side of the contact.
  if(!moved&&!carFits(car)){
    release:for(const d of [.14,.28,.48,.72,.96,1.25]){
      for(const angle of [0,.56,-.56,1.1,-1.1]){
        const c=Math.cos(angle),s=Math.sin(angle);
        const x=car.x-d*(n.x*c-n.z*s),z=car.z-d*(n.z*c+n.x*s);
        const h=drivingHeight(x,z,car.h)+.008;
        if(Math.abs(h-car.h)>.35||!clear(x,z)||!carFits({...car,x,z,h}))continue;
        Object.assign(car,{x,z,h});
        break release;
      }
    }
  }
  car.speed=car.slide=0;
  if(moved)impulse(car,vx,vz);
  else car.hit=true;
}
export function driveCar(car,dt,pedal,turn,brake,others=[],time=0,driftHeld=false){
  if(!(dt>0))return;
  const spec=carSpec(car.model);
  pedal=clamp(pedal,-1,1);
  const a=car.heading*rad,dx=Math.sin(a)*spec.axle*.5,dz=-Math.cos(a)*spec.axle*.5;
  // The same two contact heights as the renderer. Limit extreme gradients
  // from survey noise and the edges of bridge decks.
  car.h=drivingHeight(car.x,car.z,car.h)+.008;
  const slope=(drivingHeight(car.x+dx,car.z+dz,car.h)-drivingHeight(car.x-dx,car.z-dz,car.h))/spec.axle;
  const grade=9.81*clamp(slope,-.18,.18);
  // On a loose verge road tyres lose more grip than all-terrain tyres.
  const rough=Math.min(1,roughness(car.x,car.z)*(spec.roughFactor??1));
  const frames=Math.ceil(dt*60),step=dt/frames;
  for(let f=0;f<frames;f++){
    const previous=car.slipAngle||0;
    if(previous)rotateVelocity(car,previous);
    const v=car.speed,side=car.slide||0;
    pedalStep(car,spec,step,pedal,turn,brake,grade,rough);
    const distance=(v+car.speed)*step*.5,lateral=(side+car.slide)*step*.5;
    const angle=slipStep(car,spec,step,turn,driftHeld,brake,rough);
    if(angle)rotateVelocity(car,-angle);
    if(!distance&&!lateral){
      if(others.length&&contact(car,{...car},spec,others,time))return;
      continue;
    }
    // Integrate short arcs even on a dropped frame. A bumper moves at
    // most 22 cm between collision checks, including sideways impacts.
    const steering=Math.tan(car.steer)/spec.axle;
    const lateralG=Math.abs(steering)*car.speed**2/9.81;
    const push=clamp((lateralG-.7)*.145,0,.16)*(1+(car.wet||0)*.68)*clamp(.55+(car.loadAccel||0)*.068,.18,1);
    const targetCurve=steering*(1-push*(1-(car.drift||0))*clamp((Math.abs(car.speed)-14)/8+(car.wet||0)*.64,0,1));
    const response=Math.abs(car.speed)<15||angle||steering*(car.curve||0)<0?1:1-Math.exp(-step*38);
    car.curve=(car.curve??targetCurve)+(targetCurve-(car.curve??targetCurve))*response;
    const curvature=car.curve;
    // The rear pivots out faster than the nose on entry. While grip
    // returns, the travel direction smoothly catches up with the body.
    const kick=(angle-previous)*(Math.abs(angle)>Math.abs(previous)?1:.1);
    const arc=curvature*distance;
    const rotation=kick+(driftHeld&&angle?driftArc(car,spec,turn,angle,rough,distance,step,arc):arc);
    const steps=Math.max(1,Math.ceil((Math.hypot(distance,lateral)+Math.abs(rotation)*spec.length*.5)/.22));
    const travel=distance/steps,slide=lateral/steps,yaw=rotation/steps;
    for(let i=0;i<steps;i++){
      const slip=previous+(angle-previous)*(i+.5)/steps;
      const mid=car.heading*rad+yaw*.5-slip,c=Math.cos(mid),s=Math.sin(mid);
      const next={x:car.x+s*travel+c*slide,z:car.z-c*travel+s*slide,heading:(car.heading+yaw/rad+360)%360,model:car.model};
      if(others.length&&contact(car,next,spec,others,time)){endDrift(car);return;}
      const hit={};
      const level=drivingHeight(next.x,next.z,car.h);
      next.h=level+.008;
      if(car.h-next.h>=1&&onOverpass(car.x,car.z,car.h)){
        hit.x=next.x;hit.z=next.z;hit.deck=car.h;
      }
      let blocked=hit.deck!=null||!carFits(next,hit,level);
      if(blocked&&hit.prop){
        const p=hit.prop,v=velocity(car);
        if(smash(p,v.x,v.z,Math.floor(time))){
          car.propHit={x:p.x,z:p.z,...p.broken};
          bump(car,time,Math.hypot(v.x,v.z)*.45);
          const drag=p.kind==="tree"?.72:.88;
          car.speed*=drag;car.slide*=drag;
          delete hit.prop;delete hit.nx;delete hit.nz;
          blocked=!carFits(next,hit,level);
        }
      }
      if(blocked){
        endDrift(car);wallContact(car,hit,time,step*(steps-i)/steps,others);
        return;
      }
      // A sharp kerb scrubs a little speed. Charge the change in step
      // height only, so there is no persistent drag on level paving.
      if(Math.abs(next.h-car.h)>.004&&!onOverpass(next.x,next.z,next.h)){
        const step=pavementRise(next.x,next.z,next.h)-pavementRise(car.x,car.z,car.h);
        const damp=1-Math.min(.055,Math.abs(step)*(step>0?.34:.13));
        car.speed*=damp;car.slide*=damp;
      }
      car.x=next.x;car.z=next.z;car.h=next.h;car.heading=next.heading;car.hit=false;
    }
  }
}
