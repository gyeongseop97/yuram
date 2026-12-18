import {boardingStep} from "./park-boarding.js";
import {swingArc,swingBlend,belowSole,createSpring,snapSpring,stepSpring} from "./vendor/three-procedural-locomotion.js";

// The network root still travels on the collision floor. Only one pair of
// visible shoe targets and the height of their parent pelvis are adjusted.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function ease(t){t=clamp(t,0,1);return t*t*(3-2*t);}
const heel=.065,toe=.111,halfWidth=.04;
function foot(){
  return {x:0,y:0,z:0,pitch:0,bank:0,yaw:0,locked:false,ax:0,az:0,angle:0,
    surface:{height:0,pitch:0,bank:0},swing:{start:{y:0},end:{y:0},dropDelay:0}};
}
function plan(){
  return {feet:[foot(),foot()],root:createSpring(),previous:null,probe:{},first:true};
}

// Resample in the actor's storey. The collision query expects world XY,
// whereas the tile index, root and locked shoes are in region-local XZ.
function height(q,x,z){
  const {probe,position,paving,floor}=q;
  probe.x=q.originX+x;probe.y=q.originY+z;
  if(position.parkStair){
    probe.parkStair=boardingStep(position,probe);
    if(probe.parkStair===false)return floor;
  }else probe.parkStair=null;
  const y=q.terrain(probe);
  if(!Number.isFinite(y)||Math.abs(y-floor)>.32)return floor;
  if(!paving)return y;
  // A timber tread can be almost 19 cm above its continuous collision
  // ramp. The ordinary paving index accepts only the first 10.5 cm.
  return paving.height(x,z,y,q.steep?.205:.105);
}

function sample(q,foot,x,z,full){
  const {sn,cs}=q,patch=foot.surface;
  const h=height(q,x,z),back=height(q,x-sn*heel,z-cs*heel),front=height(q,x+sn*toe,z+cs*toe);
  const a=(h-back)/heel,b=(front-h)/toe;
  // Tilt on continuous slopes. At a riser the lower contact must not
  // point down into empty space or pitch the shoe like a ramp.
  const pitch=Math.abs(a-b)<.24?-Math.atan(clamp((front-back)/(heel+toe),-.64,.64)):0;
  let bank=patch.bank,base=h;
  if(full){
    const l=height(q,x-cs*halfWidth,z+sn*halfWidth),r=height(q,x+cs*halfWidth,z-sn*halfWidth);
    bank=Math.abs(l+r-2*h)<.014?Math.atan(clamp((r-l)/(2*halfWidth),-.42,.42)*Math.cos(pitch)):0;
    base+=Math.max(belowSole(h,pitch,bank,-halfWidth,0,l),belowSole(h,pitch,bank,halfWidth,0,r));
  }
  patch.height=Math.max(base,h+belowSole(h,pitch,bank,0,toe,front),h+belowSole(h,pitch,bank,0,-heel,back));
  patch.pitch=pitch;patch.bank=bank;
  return patch;
}

// Detect a level tread between two changes of height, not just the
// collision ramp. Cache the measured profile while the steps repeat.
function detectFlight(q,x,z,h){
  const {sn,cs}=q;
  const at=d=>height(q,x+sn*d,z+cs*d);
  if(Math.min(Math.abs(at(.058)-h),Math.abs(at(-.058)-h))>.006)return;
  function edge(sign){
    let a=0,b=.49;
    if(Math.abs(at(sign*b)-h)<.04)return 0;
    for(let i=0;i<10;i++){
      const mid=.5*(a+b);
      if(Math.abs(at(sign*mid)-h)<.014)a=mid;else b=mid;
    }
    return .5*(a+b)*sign;
  }
  const back=edge(-1),front=edge(1),width=front-back;
  if(!back||!front||width<.26||width>.49)return;
  const above=at(front+.048),below=at(back-.048),rise=(above-below)*.5;
  if(Math.abs(rise)<.062||Math.abs(rise)>.222||Math.abs(above+below-2*h)>.018)return;
  const center=(front+back)*.5;
  return {x:x+sn*center,z:z+cs*center,sn,cs,width,h,rise};
}

function flightFeet(q,model,x,z,scale,contactPlane,ankleHeight,walking){
  if(!q.flight&&q.lastScan!=null&&Math.hypot(q.lastScan-x,q.scanZ-z)<.12)return false;
  let flight=q.flight;
  const h=flight&&x===q.x&&z===q.z?q.standingHeight:height(q,x,z);
  q.standingHeight=h;
  if(flight){
    const d=(x-flight.x)*flight.sn+(z-flight.z)*flight.cs;
    const i=Math.round((h-flight.h)/flight.rise);
    if(Math.abs(h-flight.h-i*flight.rise)>.015||Math.abs(d-i*flight.width)>flight.width*.61||
       flight.sn*q.sn+flight.cs*q.cs<.98)flight=q.flight=null;
  }
  if(!flight){
    q.lastScan=x;q.scanZ=z;
    q.flight=flight=detectFlight(q,x,z,h);
    if(!flight)return false;
  }
  const {width,rise,sn,cs}=flight;
  const u=(x-flight.x)*sn+(z-flight.z)*cs;
  const index=Math.round((h-flight.h)/rise),offset=u-index*width;
  const t=clamp(offset/width+.5,0,1);
  const plant=Math.abs(index%2);
  let support=Infinity;
  for(let i=0;i<2;i++){
    const f=q.feet[i],loaded=i===plant||!walking;
    // The ankle sits a little behind the centre of the shoe. The pin
    // doesn't follow root motion until the opposing foot takes the load.
    let travel=walking?-.021:clamp(offset,-width*.5+heel+.012,width*.5-toe-.012),ground=h,pitch=0;
    if(!loaded){
      const ascent=rise>0,progress=ascent?t:1-t;
      f.swing.end.y=Math.abs(rise);f.swing.dropDelay=0;
      const blend=swingBlend(f.swing,progress,1,0);
      travel+=(ascent?1:-1)*(2*blend.s-1)*width;
      // Clear the near lip with the toes first, then the far lip. On
      // descent mirror both time and direction, so the heel leaves last.
      const lift=ease(progress/.24)-1+ease((progress-.305)/.245);
      ground+=Math.abs(rise)*lift+.023*swingArc(progress,1);
      pitch=-.13*Math.sin(Math.PI*blend.turn);
    }
    const longitudinal=travel-offset,side=(i?1:-1)*model.stance*scale;
    f.ax=x+cs*side+sn*longitudinal;f.az=z-sn*side+cs*longitudinal;
    f.x=((f.ax-x)*q.cs-(f.az-z)*q.sn)/scale;
    f.z=((f.ax-x)*q.sn+(f.az-z)*q.cs)/scale;
    f.y=(ground-contactPlane)/scale+ankleHeight(pitch);
    f.pitch=pitch;f.bank=0;f.yaw=0;f.locked=loaded;f.idle=!walking;
    f.angle=model.group.rotation.y;f.at=q.previous;f.surface.height=ground;
    const leg=model.legs[i],hip=leg.upper.position,span=leg.lengths[0]+leg.lengths[1]-.001;
    const w=f.x-model.pelvis.position.x-hip.x;
    support=Math.min(support,f.y-hip.y+Math.sqrt(Math.max(0,span*span-w*w-f.z*f.z)));
  }
  // Transfer the body's weight over the full tread, not all at once as
  // the rear ankle lifts. Match the reachable hip height at either edge.
  if(walking){
    const leg=model.legs[plant],span=leg.lengths[0]+leg.lengths[1]-.001;
    const projection=(width*.5+Math.sign(rise)*.021)/scale;
    const edge=ankleHeight(0)-leg.upper.position.y+Math.sqrt(Math.max(0,span*span-projection*projection));
    const p=rise>0?t:1-t,weight=p-1+.56*Math.sin(Math.PI*p);
    support=Math.min(support,edge+(h-contactPlane+Math.abs(rise)*weight)/scale);
    // Match the upper body's counter-swing to alternating foot contacts.
    model.phase=(plant+t)*.5;
  }
  model.pelvis.position.y=support-.008;
  q.root.target=support+contactPlane/scale;
  snapSpring(q.root);
  return true;
}

// In these stylised proportions a full-speed step covers several leg
// lengths. Hold a world pin for the weight-bearing interval only. Roll
// around it for heel strike and toe-off, then use the upstream swing arc.
export function groundFeet(model,position,{terrain,paving,now,delta,floor,contactPlane,wasVisible,
  phase,stance,stride,sprint,walking,scale,ankleHeight}){
  const {group,pelvis,legs}=model,{x,z}=group.position,angle=group.rotation.y;
  let q=model.footPlan;
  if(!q||!wasVisible||now<q.previous||now-q.previous>220||Math.hypot(x-q.x,z-q.z)>.85)
    q=model.footPlan=plan();
  const sn=q.sn=Math.sin(angle),cs=q.cs=Math.cos(angle);
  q.terrain=terrain;q.paving=paving;q.floor=floor;q.position=position;
  q.originX=position.x-x;q.originY=position.y-z;
  q.probe.up=position.up;q.probe.coast=position.coast;
  q.steep=Math.abs(model.grade??0)>.13||!walking&&!!q.flight;
  if(q.steep&&flightFeet(q,model,x,z,scale,contactPlane,ankleHeight,walking)){
    q.previous=now;q.x=x;q.z=z;q.first=false;
    return q.feet;
  }
  if(!q.steep)q.flight=null;
  const dt=clamp(delta,0,.12);
  const speed=q.first?Math.hypot(position.vx??0,position.vy??0):Math.hypot(x-q.x,z-q.z)/Math.max(.001,dt);
  const moving=walking&&speed>.06&&!position.blocked;
  const idle=!moving&&stride<.015;
  const reach=(.182+.034*sprint)*(idle?0:stride);
  const duty=clamp(2*reach*(model.cadence??1.4)/Math.max(.1,speed),.11,stance);
  const grade=clamp(model.grade??0,-.55,.55);
  let support=Infinity;
  for(let i=0;i<2;i++){
    const f=q.feet[i],leg=legs[i],side=i?1:-1;
    const phaseAt=(phase+i*.5+1-stance*.5+duty*.5)%1;
    const lock=idle||moving&&phaseAt<duty;
    const across=side*model.stance*scale;
    let forward,roll,lift=0;
    if(lock){
      const load=idle?.5:phaseAt/duty;
      forward=reach*(1-2*load);
      roll=idle?0:((.24+.16*sprint)*ease((load-.65)/.35)-.135*(1-ease(load/.27)))*stride;
    }else{
      const t=clamp((phaseAt-duty)/(1-duty),0,1);
      // Retain the same swing controller for descending flights, delaying
      // the vertical drop until the back of the shoe has passed the edge.
      f.swing.end.y=grade>.08?grade*2*reach:0;
      f.swing.dropDelay=grade<-.08?.39:0;
      const blend=swingBlend(f.swing,t,1-sprint,sprint);
      forward=reach*(2*blend.s-1);
      const arc=swingArc(t,1-sprint);
      roll=((.24+.16*sprint)*(1-blend.turn)-.135*blend.turn+arc*(.12+.31*sprint))*stride;
      lift=arc*(.048+.067*sprint)*stride+Math.max(0,grade*(blend.k-blend.s)*2*reach);
    }
    let sideDist=across;
    const ax=x+cs*across+sn*forward,az=z-sn*across+cs*forward;
    const gap=Math.hypot(ax-f.ax,az-f.az);
    const yaw=Math.atan2(Math.sin(f.angle-angle),Math.cos(f.angle-angle));
    const hold=lock&&f.locked&&idle===f.idle&&Math.abs(yaw)<.48&&gap<(idle?.003:.102);
    if(hold){
      sideDist=(f.ax-x)*cs-(f.az-z)*sn;
      forward=(f.ax-x)*sn+(f.az-z)*cs;
    }else{
      f.ax=ax;f.az=az;f.angle=angle;
    }
    if(!hold||Math.abs(f.surface.height-floor)>.32||now-f.at>300){
      sample(q,f,f.ax,f.az,lock||q.first);
      f.at=now;
    }
    f.locked=lock;f.idle=idle;
    const patch=f.surface;
    const pivot=(roll<0?-heel:toe)*(1-Math.cos(roll))+ankleHeight(0)*scale*Math.sin(roll);
    f.x=sideDist/scale;f.z=(forward+pivot*Math.cos(patch.pitch))/scale;
    f.y=(patch.height-contactPlane+lift-pivot*Math.sin(patch.pitch))/scale+
      ankleHeight(roll)/(Math.cos(patch.pitch)*Math.cos(patch.bank));
    f.pitch=patch.pitch+roll;f.bank=patch.bank;f.yaw=(hold?yaw:0)+side*.102*(1-stride);
    const hip=leg.upper.position,span=leg.lengths[0]+leg.lengths[1]-.00015;
    const r2=(f.x-pelvis.position.x-hip.x)**2+(f.z-hip.z)**2;
    support=Math.min(support,f.y-hip.y+Math.sqrt(Math.max(0,span*span-r2)));
  }
  // A spring follows the lower supporting shoe on stairs. Enforce actual
  // limb reach after damping so the IK solver doesn't lift the sole.
  const nominal=pelvis.position.y+.044*sprint;
  const groundHip=nominal+(floor-contactPlane)/scale;
  q.root.target=Math.min(support,groundHip+.62*(nominal-groundHip))+contactPlane/scale;
  if(q.first||Math.abs(q.root.value-q.root.target)>.55)snapSpring(q.root);
  else stepSpring(q.root,46,1,dt);
  const floorAdjusted=clamp(Math.min(support,q.root.value-contactPlane/scale),nominal-.11,nominal+.073);
  // Don't suppress the ballistic portion of a run when neither leg is loaded.
  const flight=sprint*Number(!q.feet[0].locked&&!q.feet[1].locked);
  pelvis.position.y=floorAdjusted+(Math.min(support,nominal)-floorAdjusted)*flight;
  q.previous=now;q.x=x;q.z=z;q.first=false;
  return q.feet;
}
