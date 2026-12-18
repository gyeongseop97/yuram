import {parts} from "./travel-parts.js";
import {profile,cushion} from "./model-profiles.js";
import * as T from "three";
import {rink,hillLength,hillLane,hillPoint,hillHeight,laneHalfWidth,crossScale,sportFloor,gates,gateHalfWidth,gateSide,iceEvent} from "./outdoor-sports.js";

// Static strips share one vertex-colored mesh for each venue.
export function createSportVenue(city,origin,grade){
 const vertices=[],colors=[],tint=new T.Color();
 function quad(a,b,c,d,color){
  tint.setHex(color);
  for(const v of [a,b,c,a,c,d]){vertices.push(v[0]-origin.x,v[1],v[2]-origin.y);colors.push(tint.r,tint.g,tint.b);}
 }
 function ice(t,r,h=0){
  const x=rink.x+Math.cos(t)*r*rink.rx,y=rink.y+Math.sin(t)*r*rink.ry;
  return [x,grade({x,y})+.13+h,y];
 }
 const n=96,turn=Math.PI*2/n;
 if(city==="seoul"){
  const radii=[0,.28,.287,.72,.727,.94,.95,1];
  const shades=[0xb9e3ef,0xeaf9ff,0xbce4f1,0xeaf9ff,0xbce5f0,0x80baca,0xaedbe8];
  for(let i=0;i<n;i++){
   const a=i*turn,b=(i+1)*turn;
   for(let j=1;j<radii.length;j++)quad(ice(a,radii[j-1]),ice(b,radii[j-1]),ice(b,radii[j]),ice(a,radii[j]),shades[j-1]);
   if(i>=70&&i<=73)continue;
   quad(ice(a,1),ice(b,1),ice(b,1,.56),ice(a,1,.56),i%8<4?0xeeffff:0xd9eeef);
   quad(ice(a,1,.56),ice(b,1,.56),ice(b,1,.67),ice(a,1,.67),0x327a9e);
  }
 }else{
  function vertex(s,side,h=0){const p=hillPoint(s,side);return [p.x,hillHeight(s,side)+h,p.y];}
  function crossSection(s){
   const lane=hillLane("luge",s),edge=laneHalfWidth("luge")*crossScale("luge",s);
   const sled=hillLane("sled",s),grass=laneHalfWidth("sled");
   return [-52,-43,-35,-31,lane-edge-.18,lane-edge,lane+edge,lane+edge+.18,
    sled-grass-.16,sled-grass,sled+grass,sled+grass+.16,31,39,46,52];
  }
  const shades=[0x90a469,0x829c61,0x70915b,0x79945b,0xf5e7bc,0x555e64,0xf5e7bc,0x83a05a,
   0xe3d487,0x9ab956,0xe3d487,0x84a360,0x819d60,0x8ba36a,0x9baa70];
  let prev=crossSection(-52);
  for(let s=-52;s<hillLength+2;s+=2){
   const next=crossSection(s+2),onCourse=s>=0&&s<hillLength;
   // Mown bands and closer-spaced runout stripes give the straight chute a speed reference.
   const grass=s>=202?(Math.floor(s/2)%2?0xb6b46c:0x9fa85c):(Math.floor(s/10)%2?0x9ebd60:0x89ae50);
   for(let j=0;j<shades.length;j++)
    quad(vertex(s,prev[j]),vertex(s+2,next[j]),vertex(s+2,next[j+1]),vertex(s,prev[j+1]),
     onCourse?(j===9?grass:shades[j]):0x85a263);
   if(onCourse)for(const edge of [4,7]){
    quad(vertex(s,prev[edge]),vertex(s+2,next[edge]),vertex(s+2,next[edge],.43),vertex(s,prev[edge],.43),Math.floor(s/6)%2?0xf4e8d4:0xd96749);
   }
   prev=next;
  }
  for(const [i,s] of gates.entries())for(const offset of [-gateHalfWidth,gateHalfWidth]){
   const x=hillLane("luge",s)+(gateSide(i)+offset)*crossScale("luge",s),color=i%2?0x32a3ac:0xe07540;
   quad(vertex(s,x-.075,.03),vertex(s,x+.075,.03),vertex(s,x+.075,1.32),vertex(s,x-.075,1.32),0xf8f3df);
   const tip=x+Math.sign(offset)*.48;
   quad(vertex(s,x,.85),vertex(s,tip,.99),vertex(s,tip,1.3),vertex(s,x,1.3),color);
  }
  for(const kind of ["luge","sled"])for(const s of [0,hillLength-2]){
   const width=laneHalfWidth(kind),tile=width/4,lane=hillLane(kind,s);
   for(let i=0;i<8;i++)for(let j=0;j<2;j++){
    const side=lane-width+i*tile;
    quad(vertex(s+j*.7,side,.045),vertex(s+(j+1)*.7,side,.045),vertex(s+(j+1)*.7,side+tile,.045),vertex(s+j*.7,side+tile,.045),(i+j)%2?0x344047:0xfff6dc);
   }
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
 geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
 const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:city==="seoul"?.26:.91}));
 mesh.receiveShadow=true;mesh.name=city==="seoul"?"서울광장 아이스링크":"경주 산악 루지·잔디썰매";return mesh;
}

// A bounded ring of blade marks, shared by everyone skating in this view.
export function createIceMarks(parent,origin,grade){
 const capacity=360,positions=new Float32Array(capacity*12),history=new Map(),ages=new Float64Array(capacity);
 const geometry=new T.BufferGeometry(),points=new T.BufferAttribute(positions,3);
 points.setUsage(T.DynamicDrawUsage);geometry.setAttribute("position",points);
 const lines=new T.LineSegments(geometry,new T.LineBasicMaterial({color:0xe7faff,transparent:true,opacity:.52,depthWrite:false}));
 lines.frustumCulled=false;parent.add(lines);
 let cursor=0,used=0;
 return (skaters,time)=>{
  if(!skaters.length){if(used){history.clear();used=cursor=0;geometry.setDrawRange(0,0);}lines.visible=false;return;}
  let changed=false;
  for(const p of skaters){
   if(p.sport!=="skate")continue;
   const prev=history.get(p.id),d=prev?Math.hypot(prev.x-p.x,prev.y-p.y):Infinity;
   if(d<.24&&time-prev.time<1200)continue;
   history.set(p.id,{x:p.x,y:p.y,time});
   if(!prev||time-prev.time>500||d>2||p.sportMove==="hop"&&iceEvent(p,time))continue;
   const dx=(p.y-prev.y)/d*.115,dy=(prev.x-p.x)/d*.115;let k=cursor*12;
   for(const sign of [-1,1])for(const end of [prev,p]){
    positions[k++]=end.x+sign*dx-origin.x;positions[k++]=grade(end)+.157;positions[k++]=end.y+sign*dy-origin.y;
   }
   ages[cursor]=time;cursor=(cursor+1)%capacity;used=Math.min(used+1,capacity);changed=true;
  }
  for(const [id,last] of history)if(time-last.time>1500)history.delete(id);
  for(let i=0;i<used;i++)if(ages[i]&&time-ages[i]>11000){positions.fill(0,i*12,i*12+12);ages[i]=0;changed=true;}
  if(changed){points.needsUpdate=true;geometry.setDrawRange(0,used*4);}
  lines.visible=Boolean(skaters.length&&used);
 };
}

const composite=new T.MeshStandardMaterial({vertexColors:true,roughness:.46,metalness:.10});
const equipmentCache=new Map();
function makeGear(kind){
 const {add,tube,finish}=parts(T);
 if(kind==="inline"){
  const wheel=new T.CylinderGeometry(.041,.041,.028,16).rotateZ(Math.PI/2);
  const hub=new T.CylinderGeometry(.024,.024,.032,12).rotateZ(Math.PI/2);
  const axle=new T.CylinderGeometry(.009,.009,.048,8).rotateZ(Math.PI/2);
  const block=new T.BoxGeometry();
  for(const s of [-1,1])add(block,0x2e4a66,s*.02,-.052,.049,.009,.039,.331);
  for(const z of [-.079,.007,.093,.179]){
   add(wheel,0x18243a,0,-.055,z);
   add(hub,0xff762b,0,-.055,z);
   add(axle,0xe6f6ff,0,-.055,z);
  }
  add(block,0x11314f,0,-.03,.043,.111,.034,.309);
  add(block,0x249ee8,0,.019,-.064,.13,.117,.05);
  add(block,0xff903d,0,.054,-.044,.137,.024,.106);
  return finish();
 }
 if(kind==="skate"){
  // Runner has toe rocker, heel flare and two separate boot mounts.
  const runner=profile(T,[[-.102,.004,.006,0,.076],[-.09,.006,.013,0,.081],[-.04,.006,.014,0,.081],
    [.11,.006,.014,0,.081],[.153,.006,.014,0,.078],[.184,.005,.012,0,.063],[.206,.004,.003,0,.048]],
    {axis:"z",power:.43,sides:8,paint:(j,i,x,v)=>v>.086?0xc7e5ed:0x496474});
  add(runner);
  for(const z of [-.052,.115]){
   const mount=profile(T,[[-.074,.01,.022],[-.06,.012,.027],[-.05,.031,.047],[-.035,.035,.053]],
    {power:.56,sides:8,key:"skate-trestle"});
   add(mount,0x346686,0,0,z);
  }
  return finish();
 }
 const sled=kind==="sled",shell=sled?0x16b9b0:0xf65b2f,trim=sled?0x124c51:0x28374a;
 const keel=sled?[[-.49,.23,.014,0,-.148],[-.45,.295,.036,0,-.132],[-.34,.311,.044,0,-.12],
   [.32,.308,.044,0,-.12],[.50,.294,.044,0,-.137],[.588,.27,.035,0,-.176],
   [.669,.23,.026,0,-.248],[.693,.183,.009,0,-.264]]:
   [[-.507,.16,.031,0,-.20],[-.45,.245,.064,0,-.169],[-.28,.287,.071,0,-.145],
   [.015,.293,.068,0,-.131],[.247,.251,.06,0,-.122],[.415,.236,.076,0,-.146],
   [.529,.214,.068,0,-.178],[.58,.137,.044,0,-.193],[.592,.082,.02,0,-.197]];
 add(profile(T,keel,{axis:"z",power:.39,sides:16,paint:(j,i,x,v)=>v>-.094?trim:shell}));
 const ridge=sled?[[-.455,.016,.049,.237,-.171],[-.33,.031,.085,.275,-.204],[-.2,.031,.091,.284,-.207],
   [.11,.034,.091,.283,-.206],[.38,.029,.071,.278,-.19],[.562,.022,.058,.25,-.193],[.668,.017,.032,.208,-.248]]:
   [[-.455,.034,.095,.19,-.266],[-.31,.053,.112,.23,-.255],[-.11,.049,.09,.259,-.212],
   [.112,.041,.081,.238,-.188],[.27,.033,.067,.216,-.181],[.403,.043,.079,.189,-.215],[.541,.026,.037,.164,-.211]];
 const foam=cushion(T,"seat");
 add(foam,trim,0,sled?.175:.218,-.108,.413,sled?.05:.102,sled?.52:.44);
 for(const side of [-1,1]){
  const edge=profile(T,ridge.map(([z,w,h,x,y])=>[z,w,h,side*x,y]),{axis:"z",power:.6,sides:12,
    paint:(j,i,x,v)=>i===5||i===6?0xffe3ae:shell});
  add(edge);
  if(sled){
   const runner=profile(T,[[-.412,.011,.005,0,-.091],[-.338,.024,.026,0,-.062],
     [.315,.024,.026,0,-.062],[.488,.02,.021,0,-.084],[.563,.009,.01,0,-.129]],{axis:"z",power:.46,sides:8,key:"sled-ski"});
   add(runner,trim,side*.19);
   tube(trim,.021,[[side*.281,.26,-.238],[side*.288,.326,-.185],[side*.289,.334,-.057],[side*.285,.326,.045],[side*.28,.26,.09]]);
  }else{
   const wheel=profile(T,[[-.055,.056],[-.051,.094],[-.04,.117],[-.024,.12],[.026,.12],[.042,.118],[.052,.1],[.056,.055]],
     {sides:18,key:"luge-wheel",paint:j=>j===0||j===7?0x61798b:j===1||j===6?0x283141:0x1a2531});
   const hub=profile(T,[[-.049,.082],[.049,.082],[.054,.068],[.057,.055],[.06,.027],[.069,.021]],
    {sides:12,key:"luge-hub",paint:j=>j===2||j===3?0xf5823b:0xafc5c9});
   for(const z of [-.31,.35]){
    const w=z<0?.313:.276;
    add(wheel,0xffffff,side*w,.122,z,1,1,1,0,0,-side*Math.PI/2);
    add(hub,0xffffff,side*w,.122,z,1,1,1,0,0,-side*Math.PI/2);
   }
   tube(0x8596a4,.019,[[side*.17,.189,.255],[side*.165,.322,.318],[side*.145,.415,.384]]);
   tube(trim,.03,[[side*.093,.416,.38],[side*.16,.416,.385],[side*.215,.411,.365]],4,10);
  }
 }
 if(sled){
  tube(0xfaf0cd,.009,[[-.16,.261,.674],[-.164,.246,.567],[0,.195,.357],[.164,.246,.567],[.16,.261,.674]],14);
 }else{
  add(cushion(T,"back"),shell,0,.354,-.357,.539,.337,.118);
  add(cushion(T,"back"),trim,0,.341,-.308,.383,.256,.058);
  tube(trim,.02,[[-.13,.416,.38],[0,.418,.39],[.13,.416,.38]],4);
 }
 return finish();
}
function equipment(model,kind){
 const group=new T.Group();
 if(!equipmentCache.has(kind))equipmentCache.set(kind,makeGear(kind));
 const mount=parent=>{
  const mesh=new T.Mesh(equipmentCache.get(kind),composite);
  mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
 };
 if(kind==="skate"||kind==="inline")group.userData.blades=model.legs.map(leg=>mount(leg.end));
 else mount(group);
 model.group.add(group);return group;
}
export function poseSport(model,p,clock,floor){
 const kind=p.daeguRide?.kind==="inline"?"inline":p.sport;
 if(kind!==model.sportKind){
  if(model.sportKind==="sled"||model.sportKind==="luge")model.body.rotation.x=0;
  model.body.rotation.y=0;
  if(model.sportGear){for(const b of model.sportGear.userData.blades??[])b.removeFromParent();model.sportGear.removeFromParent();}
  model.sportKind=kind;model.sportGear=kind?equipment(model,kind):null;
 }
 if(!kind)return;
 if(kind!=="skate"&&kind!=="inline"){
  const yaw=(p.heading??270)*Math.PI/180;
  const ahead={x:p.x+.65*Math.sin(yaw),y:p.y-.65*Math.cos(yaw)};
  const pitch=Math.atan2(sportFloor(p)-sportFloor(ahead),.65);
  model.sportGear.position.y=floor-model.group.position.y;
  model.sportGear.rotation.x=pitch;model.body.rotation.x=pitch;
  return;
 }
 model.body.rotation.y=0;
 const event=iceEvent(p,clock),speed=Math.min(1,Math.hypot(p.vx??0,p.vy??0)/7);
 const sway=Math.sin(clock*.0045)*speed;
 model.body.rotation.z+=sway*.1;model.chest.rotation.x+=speed*.14;
 model.legs[0].upper.rotation.z+=.12*sway;model.legs[1].upper.rotation.z-=.12*sway;
 if(event){
  const t=event.t,arc=Math.sin(Math.PI*t);
  if(event.kind==="fall"){model.body.rotation.z+=Math.min(1,t*5,(1-t)*4)*1.38;model.body.position.y-=arc*.12;}
  else if(event.kind==="spin"){model.body.rotation.y+=Math.PI*2*t;model.body.position.y+=arc*.08;}
  else {model.body.position.y+=arc*.68;model.chest.rotation.x+=arc*.22;}
 }
}
