import {profile} from "./model-profiles.js";
import {parts as boatParts} from "./travel-parts.js";
import * as T from "three";
import {districtMeshes} from "./gyeongju-mesh.js";
import {RAFT_DECK_HEIGHT,RAFT_DOCK_WIDTH,RAFT_LENGTH,RAFT_SEAT_HEIGHT,RAFT_WIDTH,raftHeave,
 raftPierHeight,raftSeatOffsets,raftStops} from "./gyeongju-raft-layout.js";
import {footBathSeatBase} from "./walker-model.js";
import {localGyeongju} from "./region-coordinates.js";

const p=(x,y,z)=>({x,y,z});
const bark=[0x816443,0x735435,0x8b6846,0x6d503a,0x957150];
const cedar=[0xaa865c,0xb49368,0x987652,0xaf8a63];
const hemp=0xb99c6f,weathered=0x755a40;

// Wrist targets use the walker's seated frame. The shaft starts at the same upper grip in hull space.
export function makeRaftStroke(){
 const hands=[new T.Vector3(),new T.Vector3()],origin=new T.Vector3(),axis=new T.Vector3();
 const stroke={hands,origin,axis},base=footBathSeatBase(RAFT_SEAT_HEIGHT);
 return function at(boat,seat,time){
  const slot=raftSeatOffsets[seat];
  if(!boat?.helm||!slot)return null;
  const side=slot.side<0?-1:1,outer=side>0?1:0;
  const effort=Math.min(1,Math.abs(boat.throttle||0)+Math.abs(boat.turn||0));
  const phase=(time%1700)*2*Math.PI/1700*(boat.throttle<0?-1:1);
  const sweep=Math.sin(phase)*effort,dip=Math.cos(phase)*effort;
  const top=hands[1-outer],lower=hands[outer];
  top.set(-side*.075,RAFT_SEAT_HEIGHT+.385-base,.158-.034*sweep);
  lower.set(side*.20,RAFT_SEAT_HEIGHT+.210-base+.040*dip,.174+.113*sweep);
  origin.set(slot.side+top.x,base+top.y,slot.forward+top.z);
  axis.subVectors(lower,top).normalize();
  return stroke;
 };
}

function rope(k,points,r,color=hemp){
 for(let i=1;i<points.length;i++)k.beam(points[i-1],points[i],r,color);
}
export function drawRaftPiers(k){
 for(const stop of raftStops){
  const {land,dockEnd}=stop,dx=dockEnd.x-land.x,dz=dockEnd.z-land.z,length=Math.hypot(dx,dz);
  const yaw=Math.atan2(dx,dz),nx=dz/length,nz=-dx/length,half=RAFT_DOCK_WIDTH/2;
  const at=(u,v)=>({x:land.x+u*nx+dx*v/length,z:land.z+u*nz+dz*v/length});
  const deck=v=>raftPierHeight(at(0,Math.max(.01,Math.min(length-.01,v))));
  const pt=(u,h,v)=>{const q=at(u,v);return p(q.x,h,q.z);};
  const n=Math.ceil(length/.24),depth=length/n;
  for(let i=0;i<n;i++){
   const v=(i+.5)*depth,q=at(0,v),pitch=-Math.atan2(deck(v+depth/2)-deck(v-depth/2),depth);
   k.piece(q.x,deck(v)-.048,q.z,RAFT_DOCK_WIDTH,.098,depth-.012,cedar[(i*7)%cedar.length],yaw,pitch);
  }
  for(const u of [-half*.72,half*.72]){
   for(const v of [length*.30,length*.66,length-.22]){
    const q=at(u,v);k.column(q.x,-.02,q.z,.17,.61,.17,weathered);
   }
   k.beam(pt(u,deck(2.5)-.16,2.5),pt(u,deck(length)-.16,length),.096,weathered);
  }
  // One rope handrail guides the approach. The other side and the tip stay open for boarding.
  const positions=[.45,length*.42,length-.6],side=half+.07;
  for(const v of positions){
   const q=at(side,v),h=deck(v);
   k.column(q.x,h+.26,q.z,.13,.98,.13,weathered);
   k.column(q.x,h+.67,q.z,.15,.055,.15,hemp);
  }
  for(let i=1;i<positions.length;i++){
   const a=positions[i-1],b=positions[i],m=(a+b)/2;
   rope(k,[pt(side,deck(a)+.66,a),pt(side,deck(m)+.51,m),pt(side,deck(b)+.66,b)],.024);
  }
  const bollard=at(-half-.035,length-.48);
  k.column(bollard.x,.32,bollard.z,.19,.65,.19,weathered);
  for(let j=0;j<3;j++)k.column(bollard.x,.50+j*.042,bollard.z,.22,.035,.22,hemp);
 }
}

function buildLogRaft(parent){
 const hull=new T.Group(),parts=new T.Group();hull.name="남천 나룻뗏목";hull.add(parts);parent.add(hull);
 const timber=boatParts(T),k=districtMeshes(parts),count=9,spacing=RAFT_WIDTH/count,half=RAFT_LENGTH/2;
 // Exposed, uneven pine ends frame a narrow flush deck of sawn planks.
 for(let i=0;i<count;i++){
  const x=(i-(count-1)/2)*spacing,r=spacing*(.53+(i%3)*.012);
  const h=RAFT_DECK_HEIGHT-.10-r,front=half-((i*3)%5)*.036,back=-half+(i%4)*.035;
  // Each ring of bark runs the length of a log. Vary the radius along the
  // grain and draw the end grain on the same mesh so no discs can overlap.
  const log=profile(T,[[back-.002,.13],[back,.44],[back+.001,.52],[back+.002,.8],[back+.005,.923],
    [back+.031,1],[back+.19,.992],[-.57,.977],[.46,.953],[front-.21,.944],[front-.025,.928],
    [front-.006,.88],[front-.003,.74],[front-.001,.51],[front,.36],[front+.002,.119]],
    {axis:"z",sides:14,shape:(u,v,d,angle,j)=>{
      const wave=Math.sin(angle*3+i)*.038+Math.cos(angle*5-i*.7)*.021;
      return [u*(1+wave),v*(1+wave*.78),d+Math.sin(angle*4+i)*.009*Math.hypot(u,v)];
    },paint:(j,a)=>j<5||j>10?[0xa9794f,0xcb9e72,0x916238,0xe0b886,0xac7845][Math.min(j,15-j)]:
      a%5===i%5?bark[(i+2)%bark.length]:bark[i%bark.length]});
  timber.add(log,0xffffff,x,h,0,r,r,1);
 }
 for(const z of [-1.62,1.62]){
  k.beam(p(-1.13,.251,z),p(1.13,.251,z),.061,weathered);
  // Separate lashings cinch each pair of float logs to the crossbar.
  for(let i=0;i<count;i+=2){
   const x=(i-(count-1)/2)*spacing;
   for(const offset of [-.025,.025])rope(k,[p(x-.085,.19,z-.115+offset),p(x-.056,.309,z-.052+offset),
    p(x+.06,.309,z+.047+offset),p(x+.085,.18,z+.105+offset)],.019);
  }
 }
 for(const z of [-1.14,0,1.14])k.beam(p(-1.08,.249,z),p(1.08,.249,z),.044,weathered);
 const plankCount=9,deckLength=2.83,each=deckLength/plankCount;
 for(let i=0;i<plankCount;i++){
  const z=-deckLength/2+(i+.5)*each;
  const plank=profile(T,[[-.5,.432,.419],[-.49,.497,.494],[.49,.497,.494],[.5,.432,.419]],
    {axis:"x",sides:12,power:.17,key:"raft-plank"});
  timber.add(plank,cedar[(i*7)%cedar.length],0,RAFT_DECK_HEIGHT-.034,z,RAFT_WIDTH-.20,.068,each-.012);
  for(const side of [-1,1]){
   const nail=profile(T,[[-.004,.014],[.002,.012],[.004,.01]],{sides:7,key:"deck-pin"});
   timber.add(nail,0x493e35,side*(RAFT_WIDTH*.5-.185),RAFT_DECK_HEIGHT,z);
  }
 }
 for(const {side:x,forward:z,headingOffset} of raftSeatOffsets){
  const h=RAFT_SEAT_HEIGHT,yaw=-headingOffset*Math.PI/180;
  for(const offset of [-.21,.21])k.piece(x+offset,(RAFT_DECK_HEIGHT+h-.064)/2,z,.088,h-.064-RAFT_DECK_HEIGHT,.29,weathered,yaw);
  k.piece(x,h-.045,z,.61,.08,.37,0x88704c,yaw);
  k.piece(x,h-.012,z,.56,.024,.32,0xbda46b,yaw);
  for(const strip of [-.19,.19])k.piece(x+strip,h+.0006,z,.022,.003,.32,0x8e754f,yaw);
 }
 // The stern fork holds the sweep when nobody has the helm.
 k.beam(p(.92,.31,-1.16),p(.92,.68,-1.16),.037,weathered);
 for(const u of [-1,1])k.beam(p(.92,.63,-1.16),p(.92+u*.085,.75,-1.16),.025,weathered);
 k.finish();
 const wood=new T.MeshStandardMaterial({vertexColors:true,roughness:.84});
 const hullMesh=new T.Mesh(timber.finish(),wood);hullMesh.castShadow=hullMesh.receiveShadow=true;hull.add(hullMesh);
 const oar=new T.Group();oar.name="뱃사공의 노";hull.add(oar);
 const sweep=profile(T,[[-.055,.022],[-.049,.039],[-.01,.042],[.028,.036],[.035,.031],[.31,.03],[.37,.033],
   [.49,.03],[1.34,.029],[1.48,.031,.028],[1.57,.051,.023],[1.69,.096,.018],[1.85,.105,.014],
   [1.974,.091,.012],[2.011,.058,.011],[2.02,.029,.009]],
   {key:"namcheon-sweep",sides:14,paint:(j,i)=>j===2||j===6||j===10?0x4b443a:j>=14?0x633c2e:i%7===0?0xcaa078:0xa57546});
 const paddle=new T.Mesh(sweep,wood);paddle.castShadow=true;oar.add(paddle);
 return {hull,oar};
}

export function createRaftScene(town){
 let model;
 const rest=new T.Vector3(.59,.93,-.25),restAxis=new T.Vector3(.72,-.56,-1.93).normalize();
 const across=new T.Vector3(),normal=new T.Vector3(),forward=new T.Vector3(0,0,1),rotation=new T.Matrix4();
 return function update(time,eye,pose,stroke){
  const local=pose&&localGyeongju(pose);
  if(!local||Math.hypot(eye.x-local.x,eye.z-local.z)>420){if(model)model.hull.visible=false;return;}
  model??=buildLogRaft(town);
  const {hull,oar}=model;
  hull.visible=true;hull.position.set(local.x,raftHeave(time),local.z);
  hull.rotation.y=(180-pose.heading)*Math.PI/180;
  const axis=stroke?.axis??restAxis;
  oar.position.copy(stroke?.origin??rest);
  across.crossVectors(axis,forward).normalize();normal.crossVectors(across,axis);
  oar.quaternion.setFromRotationMatrix(rotation.makeBasis(across,axis,normal));
 };
}
