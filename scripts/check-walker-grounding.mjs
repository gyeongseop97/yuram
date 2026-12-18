import assert from "node:assert/strict";
import {groundFeet} from "../public/walker-grounding.js";
import {pavingContact} from "../public/paving-contact.js";
import {advanceGait,ankleHeight,supportHeight} from "../public/foot-motion.js";
import {gbRoyalPavilion,gwanghwamun} from "../public/gyeongbok-layout.js";
import {loftHeight} from "../public/layout.js";
import {swingArc} from "../public/vendor/three-procedural-locomotion.js";

const scale=.675,close=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<=e,a+" ≠ "+b);
const avatar=()=>({stride:0,phase:0,cadence:0,stance:.122,grade:0,
  group:{position:{x:0,z:0},rotation:{y:0}},pelvis:{position:{x:0,y:.809,z:0}},
  legs:[-1,1].map(side=>({upper:{position:{x:.099*side,y:-.014,z:0}},lengths:[.361,.343]}))});
function frame(m,p,terrain,now,delta,paving=null){
  const speed=Math.hypot(p.vx,p.vy),walking=speed>.04,sprint=speed>3?1:0;
  const {x,z}=m.group.position;
  const floor=terrain(p),ground=paving?paving.height(x,z,floor):floor;
  advanceGait(m,delta,speed,sprint,walking,false);
  const {phase,stride}=m;
  m.pelvis.position.y=sprint?.746:supportHeight(.704,m.legs[0].upper.position,m.stance,phase,stride);
  const feet=groundFeet(m,p,{terrain,paving,now,delta,floor,contactPlane:ground,wasVisible:now>0,
    phase,stance:sprint?.317:.535,stride,sprint,walking,scale,ankleHeight});
  for(const f of feet){
    for(const k of ["x","y","z","yaw","pitch","bank"])assert.ok(Number.isFinite(f[k]),k);
    const hip=m.pelvis.position;
    assert.ok(hip.y>.29&&hip.y<1.38);
  }
  return feet;
}

// Real collision ramp and the timber treads drawn in gyeongbok.js. A
// vector stand-in keeps this geometry check independent of the renderer.
class Vector3{fromArray([x,y,z]){Object.assign(this,{x,y,z});return this;}}
const paving=pavingContact({Vector3});
const {floor,base,stairs}=gbRoyalPavilion,rise=(floor-base)/27;
const X=gwanghwamun.x-300,Z=gwanghwamun.y-225;
for(const stair of stairs){
  const stride=(stair.head-stair.foot)/27;
  for(let i=0;i<27;i++){
    const center=X+stair.foot+stride*(i+.5),half=Math.abs(stride)/2+.015;
    const top=base+(i+1)*rise,z1=Z-stair.north+.12,z2=Z-stair.south-.12;
    paving.face([[center-half,top,z1],[center+half,top,z1],[center+half,top,z2],[center-half,top,z2]],
      [0,1,2,0,2,3]);
  }
}
let stairFrames=0,changes=0;
for(const stair of stairs)for(const direction of [-1,1])for(const speed of [1.32,2.58,6.675])for(const hz of [30,60,120]){
  const m=avatar(),dx=Math.sign(stair.head-stair.foot)*direction;
  m.grade=direction*.48;m.group.rotation.y=dx*Math.PI/2;
  const p={x:0,y:gwanghwamun.y-(stair.south+stair.north)/2,vx:dx*speed,vy:0};
  let last=null,locks=0;
  for(let frameIndex=0;frameIndex*speed/hz<8.65;frameIndex++){
    const d=.73+frameIndex*speed/hz;
    p.x=gwanghwamun.x+(direction>0?stair.foot:stair.head)+dx*d;
    m.group.position.x=p.x-300;m.group.position.z=p.y-225;
    const feet=frame(m,p,loftHeight,frameIndex*1000/hz,1/hz,paving);
    assert.ok(m.footPlan.flight,"missed tread at "+p.x);
    const loaded=feet.filter(f=>f.locked);
    assert.equal(loaded.length,1);
    const f=loaded[0],side=feet.indexOf(f);
    const shoe={x:f.ax+300,y:f.az+225},h=loftHeight(shoe);
    close(f.surface.height,paving.height(f.ax,f.az,h,.205));
    const hip=m.legs[side].upper.position;
    const extension=Math.hypot(f.x-hip.x,f.y-hip.y-m.pelvis.position.y,f.z);
    assert.ok(extension<.705,"pinned leg too far for IK");
    if(last&&last.side===side){
      close(last.x,f.ax,.001);close(last.h,f.surface.height,.001);
    }else if(last){
      close((f.surface.height-last.h)*direction,rise,.001);locks++;
    }
    last={side,x:f.ax,h:f.surface.height};stairFrames++;
  }
  assert.ok(locks>=21&&locks<=23);
  changes+=locks;
}

// Smooth slopes must rotate the shoes instead of invoking the stair gait.
for(const grade of [-.48,-.1,0,.27,.48]){
  const m=avatar(),p={x:0,y:0,vx:0,vy:0};
  let samples=0;
  m.grade=grade;
  const terrain=p=>{samples++;return 4+p.y*grade+p.x*.09;};
  for(let i=0;i<120;i++){
    const feet=frame(m,p,terrain,i*1000/60,1/60);
    assert.ok(!m.footPlan.flight);
    for(const f of feet){
      close(f.pitch,-Math.atan(grade));assert.ok(f.bank>.07&&f.locked);
    }
  }
  assert.ok(samples<240,"idle probe budget");
  p.x=90;m.group.position.x=90;
  for(const f of frame(m,p,terrain,3000,.016))assert.ok(Math.abs(f.ax-90)<.1);
}
for(const speed of [1.32,2.58,3.85,6.675]){
  const m=avatar(),p={x:0,y:0,vx:0,vy:speed};
  let pins=0,n=0,previous;
  for(let i=0;i<240;i++){
    m.group.position.z=p.y=i*speed/60;
    const feet=frame(m,p,()=>{n++;return 0;},i*1000/60,1/60);
    assert.ok(m.pelvis.position.y>.71);
    for(const [j,f] of feet.entries())if(i>50&&previous[j].locked&&f.locked){
      close(f.az,previous[j].az);pins++;
    }
    previous=feet.map(f=>({az:f.az,locked:f.locked}));
  }
  assert.ok((n-240)/240<6.2&&pins>20);
}
for(const walk of [0,.5,1]){
  close(swingArc(0,walk),0);close(swingArc(1,walk),0);
  close(swingArc(.38-.13*walk,walk),1);
}
console.log("Grounded walking passed:",stairFrames,"frames,",changes,
  "tread changes on both flights, ascent/descent, ramps, flat shoe pins and idle probe budget.");

// Optional local Three r180 module: verify the rendered trainer, not just
// the requested joint positions. No CDN or browser is needed to run it.
if(process.argv[2]){
  const {pathToFileURL}=await import("node:url");
  const T=await import(pathToFileURL(process.argv[2]).href);
  const {makeWalkerModels}=await import("../public/walker-model.js");
  const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),
    measureText:s=>({width:16*s.length})},{get:(o,k)=>o[k]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  const root=new T.Group(),v=new T.Vector3();
  const kit=makeWalkerModels(T,root,{wx:x=>x-300,wz:z=>z-225},()=>Object.assign(()=>{},{dispose(){}}));
  const model=kit.create(0xe67f62,null,null,"motion");
  for(const speed of [1.32,2.58,6.675]){
    const p={x:gwanghwamun.x+stairs[1].foot+1.35,y:gwanghwamun.y-442.75,
      heading:90,character:"woman",look:{hair:"twintails",outfit:"jacket"},stepping:true,running:speed>3,vx:speed,vy:0};
    for(let i=0;i<54;i++){
      const now=5000+i*1000/60;
      p.x+=speed/60;
      kit.update(model,p,{now,clock:now,delta:1/60,floor:loftHeight(p),terrain:loftHeight,paving,slope:.48});
      root.updateMatrixWorld(true);
      const feet=model.footPlan.feet,j=feet.findIndex(f=>f.locked);
      const shoe=model.legs[j].foot,points=shoe.geometry.attributes.position;
      let sole=Infinity;
      for(let k=0;k<points.count;k++)sole=Math.min(sole,v.fromBufferAttribute(points,k).applyMatrix4(shoe.matrixWorld).y);
      assert.ok(sole>=feet[j].surface.height-.0001&&sole<feet[j].surface.height+.003);
      close(model.legs[j].end.getWorldPosition(v).x,feet[j].ax,.001);
    }
  }
  console.log("Rendered shoe contact passed on 162 frames.");
}
