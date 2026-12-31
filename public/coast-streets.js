import * as T from "three";
import {paintMaterial} from "./road-paint.js";
import {geo,headland,harborStops} from "./pohang-layout.js";
import {parkRoad} from "./space-walk-layout.js";
import {coastalRetailBlocks} from "./coast-retail-layout.js";
import {tavernBlockIndex} from "./coast-tavern-layout.js";
import {wetAsphalt,asphaltMap,pavingMeters} from "./daegu-paving-materials.js";
import {ribbon as band,lineRuns,cornerWalks,hairpins,gutter,streetPalette} from "./street-kit.js";
import {kerbMesh,kerbCells,wheelMesh} from "./street-kit-mesh.js";
import {laneWear} from "./street-wear.js";
import {addStreetService,sideRuns} from "./street-service.js";
import {dressGround,groundMaterial} from "./ground-texture.js";
import {pohangStreets,seafront,landLevel,roadLevel,walkBase,markLevel,walkWidth,platformTop} from "./pohang-streets.js";
export {harborBusRoute} from "./coast-bus-route.js";

function flatMesh(parent,coords,color,options={}){
 if(!coords.length)return;
 const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(coords,3));g.computeVertexNormals();
 const m=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.95,side:T.DoubleSide,...options}));m.receiveShadow=true;parent.add(m);return m;
}
// 대구와 같은 질감을 쓰는 바닥 면. 질감은 땅에 고정되어 이웃한 면과 이음매 없이 이어진다.
function pavedMesh(parent,coords,material,unit,shade){
 if(!coords.length)return;
 const count=coords.length/3,uv=new Float32Array(count*2),g=new T.BufferGeometry();
 for(let i=0;i<count;i++){uv[i*2]=coords[i*3]/unit;uv[i*2+1]=coords[i*3+2]/unit;}
 g.setAttribute("position",new T.Float32BufferAttribute(coords,3));
 g.setAttribute("uv",new T.BufferAttribute(uv,2));
 if(shade)g.setAttribute("color",new T.BufferAttribute(new Float32Array(count*3).fill(shade),3));
 g.computeVertexNormals();
 const m=new T.Mesh(g,material);m.receiveShadow=true;parent.add(m);return m;
}
function ribbon(coords,a,b,width,y){
 const d=Math.hypot(a.x-b.x,a.z-b.z);if(!d)return;
 const nx=(b.z-a.z)*width/(2*d),nz=(a.x-b.x)*width/(2*d);
 coords.push(a.x+nx,y,a.z+nz,a.x-nx,y,a.z-nz,b.x+nx,y,b.z+nz,b.x+nx,y,b.z+nz,a.x-nx,y,a.z-nz,b.x-nx,y,b.z-nz);
}
// 키트가 돌려주는 사각형 [[x,z]×4]을 위를 보는 삼각형 두 장으로 옮긴다.
function lay(coords,quads,y,keep){
 for(const [a,b,c,d] of quads){
  if(keep&&!keep((a[0]+b[0]+c[0]+d[0])/4,(a[1]+b[1]+c[1]+d[1])/4))continue;
  coords.push(a[0],y,a[1],b[0],y,b[1],c[0],y,c[1],c[0],y,c[1],b[0],y,b[1],d[0],y,d[1]);
 }
}
// 길이 끝나거나 여러 갈래가 만나는 점을 메우는 둥근 판. inner 가 있으면 고리 모양이다.
function disc(coords,p,radius,y,inner=0,keep){
 for(let k=0;k<16;k++){
  const a=k*Math.PI/8,b=(k+1)*Math.PI/8,sa=Math.sin(a),ca=Math.cos(a),sb=Math.sin(b),cb=Math.cos(b);
  if(keep&&!keep(p.x+(sa+sb)*radius/2,p.z+(ca+cb)*radius/2))continue;
  if(inner>0){
   coords.push(p.x+sa*inner,y,p.z+ca*inner,p.x+sa*radius,y,p.z+ca*radius,p.x+sb*radius,y,p.z+cb*radius,
    p.x+sa*inner,y,p.z+ca*inner,p.x+sb*radius,y,p.z+cb*radius,p.x+sb*inner,y,p.z+cb*inner);
  }else coords.push(p.x,y,p.z,p.x+sa*radius,y,p.z+ca*radius,p.x+sb*radius,y,p.z+cb*radius);
 }
}
function buildParkShore(scene){
 const g=[],sides=[],vertices=headland.map(([x,z])=>new T.Vector2(x,z));
 for(const tri of T.ShapeUtils.triangulateShape(vertices,[]))for(const i of tri)g.push(headland[i][0],1.845,headland[i][1]);
 for(let j=1;j<headland.length-2;j++){
  const [x,z]=headland[j-1],[u,v]=headland[j];
  sides.push(x,1.845,z,u,1.845,v,x,-1.4,z,x,-1.4,z,u,1.845,v,u,-1.4,v);
 }
 // 곶 위의 풀밭과 흙 비탈. 모든 도시가 함께 쓰는 땅 질감을 입는다.
 const top=flatMesh(scene,g,0x9da88a,{roughness:1}),bank=flatMesh(scene,sides,0x9b9382,{roughness:1});
 if(top){dressGround(top.material,"meadow");top.material.userData.seasonFoliage="ground";}
 if(bank)dressGround(bank.material,"earth");
}
// 차선. 노란 선은 마주 오는 차를, 흰 선은 같은 방향의 차로와 차도 가장자리를 가른다.
function paintLanes(chain,net,yellow,white){
 const start=chain.trim[0]?.s??0,end=chain.length-(chain.trim[1]?.s??0);
 if(end-start<7)return;
 const marks=chain.marks??[],other=s=>s.line===chain;
 // 다른 길과 겹치는 교차로 안, 횡단보도 위에는 긋지 않는다.
 const clear=only=>(x,z,u,f)=>!only(f.q.road,f)||net.space(x,z,other)<.4||marks.some(m=>Math.abs(u-m.d)<m.half+.2);
 const draw=(target,only,offset,width,dash=0,gap=0)=>target.push(...lineRuns(chain,offset,width,{dash,gap,start,end,blocked:clear(only)}));
 // 일방통행 차도에서 나란히 달리는 맞은편 차도가 있는 쪽(+1 오른쪽, -1 왼쪽, 없으면 0).
 // 자료의 선분 방향이 통행 방향과 늘 같지는 않으므로 분리대의 위치로 가린다.
 const medians=new Map();
 const median=f=>{
  if(medians.has(f))return medians.get(f);
  const half=(f.p.half+f.q.half)/2+1,cx=(f.p.x+f.q.x)/2,cz=(f.p.z+f.q.z)/2;
  let side=0,room=Infinity;
  for(const s of [-1,1]){
   const m=net.near(cx-f.dz*s*half,cz+f.dx*s*half,o=>o.line===chain||!o.road.oneWay);
   if(m.hit&&m.space<room&&Math.abs(f.dx*m.hit.dx+f.dz*m.hit.dz)>.9*m.hit.len){side=s;room=m.space;}
  }
  medians.set(f,side);
  return side;
 };
 const twoWay=r=>!r.oneWay&&r.width>=6.4,wide=r=>twoWay(r)&&r.width>=13,narrow=r=>twoWay(r)&&r.width<13;
 draw(yellow,narrow,0,.115);
 for(const side of [-.13,.13])draw(yellow,wide,side,.105);
 for(const side of [-1,1]){
  draw(white,wide,half=>side*half*.5,.11,3,5);
  draw(white,twoWay,half=>side*(half-.25),.11);
 }
 // 일방통행 차도: 차로 사이는 흰 점선, 중앙분리대 쪽 가장자리는 노란 실선, 바깥쪽은 흰 실선.
 const oneWay=r=>r.oneWay&&r.width>=6.4;
 for(const lanes of [2,3,4]){
  const only=r=>oneWay(r)&&Math.max(1,Math.round(r.width/3.25))===lanes;
  for(let k=1;k<lanes;k++)draw(white,only,half=>half*(2*k/lanes-1),.11,3,6);
 }
 draw(yellow,(r,f)=>oneWay(r)&&median(f)!==0,(half,f)=>median(f)*(half-.25),.115);
 for(const side of [-1,1])draw(white,(r,f)=>oneWay(r)&&median(f)!==side,half=>side*(half-.25),.11);
}
export function buildHarborStreet(scene,paving){
 const batches=new Map(),unit=new T.BoxGeometry(),object=new T.Object3D();
 function box(color,x,y,z,w,h,d,angle=0,platform=false){
  object.position.set(x,y,z);object.scale.set(w,h,d);object.rotation.set(0,angle,0);object.updateMatrix();
  const cell=(platform?'stop/':'')+Math.floor(x/200)+","+Math.floor(z/200);
  if(!batches.has(cell))batches.set(cell,[]);
  batches.get(cell).push({matrix:object.matrix.clone(),color});
 }
 buildParkShore(scene);
 const streets=pohangStreets(),{net}=streets;
 addStreetService(scene,sideRuns(streets.sections,s=>s.road.kind==="side"&&s.a.x>-1200),
   (x,z)=>landLevel+streets.rise(x,z),(x,z)=>!seafront(x,z)&&net.space(x,z)>.4,20);
 const roadBed=[],walkBed=[],yellow=[],white=[],wear=laneWear();
 // 해변 산책로 쪽은 그쪽 포장이 차도 가장자리까지 이어지므로 바탕 보도를 깔지 않는다.
 const inland=(x,z)=>!seafront(x,z);
 for(const chain of net.chains){
  const reach=half=>half+gutter+walkWidth[chain.points[0].road.kind]+.06;
  lay(roadBed,band(chain,half=>[-half,half]),roadLevel);
  for(const p of hairpins(chain))disc(roadBed,p,p.half,roadLevel);
  // 연석이 낮아지는 교차로 모퉁이와 횡단보도 앞에서 드러나는 평평한 보도.
  lay(walkBed,band(chain,half=>[-reach(half),.1-half]),walkBase,inland);
  lay(walkBed,band(chain,half=>[half-.1,reach(half)]),walkBase,inland);
  lay(walkBed,cornerWalks(chain,reach(0)),walkBase,inland);
  paintLanes(chain,net,yellow,white);
  wear.street(chain,net);
 }
 const tracks=wheelMesh(wear,roadLevel+.005);
 if(tracks)scene.add(tracks);
 for(const end of net.ends){
  // 다른 길 속으로 깊이 들어가 끝나는 곳은 그 길이 이미 덮고 있다.
  if(end.inside>1)continue;
  disc(roadBed,end,end.half,roadLevel);
  disc(walkBed,end,end.half+gutter+walkWidth[end.road.kind]+.06,walkBase,end.half-.1,inland);
 }
 const asphalt=wetAsphalt(new T.MeshStandardMaterial({map:asphaltMap(),roughness:.95,side:T.DoubleSide}));
 // 인도의 판석은 모든 도시가 함께 쓰는 질감이다. 색은 연석 옆 화강석 띠와 맞춘다.
 const pavers=groundMaterial("slab",[190,185,176],{roughness:.92,side:T.DoubleSide});
 for(const m of [pavedMesh(scene,walkBed,pavers,pavingMeters.walk),pavedMesh(scene,roadBed,asphalt,pavingMeters.street)])
  if(m)paving?.mesh(m.geometry,m.matrix);
 // 차선은 한 장의 면으로 모은다. 먼 곳에서 차도와 겹쳐 깜박이지 않게 살짝 앞으로 당겨 그린다.
 // Crossings are painted along the road axis with stripes spanning its width.
 // 횡단보도 띠도 솟은 판이 아니라 차선과 같은 도료로 칠한 면이다.
 const stripes=[];
 for(const c of streets.crossings){
  const {frame:f,centre}=c,{roadWidth}=f.stop;
  for(let off=.65;off<roadWidth-.3;off+=1.05){
   const at=f.at(13.2,centre-roadWidth*.5+off);
   const cos=Math.cos(f.yaw),sin=Math.sin(f.yaw),corner=(lx,lz)=>[at.x+lx*cos+lz*sin,at.z-lx*sin+lz*cos];
   stripes.push([corner(-.255,-1.55),corner(.255,-1.55),corner(-.255,1.55),corner(.255,1.55)]);
  }
 }
 const lines=[],tints=[],tint=new T.Color();
 for(const [quads,hex,level=markLevel] of [[yellow,streetPalette.yellow],[white,streetPalette.white],[stripes,streetPalette.crossing,markLevel+.004]]){
  const from=lines.length;lay(lines,quads,level);
  tint.setHex(hex);
  for(let i=from;i<lines.length;i+=3)tints.push(tint.r,tint.g,tint.b);
 }
 if(lines.length){
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(lines,3));g.setAttribute("color",new T.Float32BufferAttribute(tints,3));
  g.computeVertexNormals();
  // 모든 도시가 함께 쓰는 노면 도료: 두께 없이 바닥에 붙고, 골재 결이 비치며 군데군데 닳는다.
  const paint=new T.Mesh(g,paintMaterial(0xffffff,{vertexColors:true,side:T.DoubleSide,offset:2}));
  paint.name="차선";paint.receiveShadow=true;scene.add(paint);
 }
 // 측구·화강석 연석·올림 보도. 구획마다 한 덩어리로 만들어 먼 구획은 그리지 않는다.
 const kerbs=kerbCells(streets.sections,120).map(cell=>{
  const mesh=kerbMesh(cell.sections,()=>roadLevel,{flat:true});
  scene.add(mesh);mesh.updateMatrixWorld(true);
  return {mesh,x:cell.x,z:cell.z};
 });
 // 가로등은 보도 위에 선다. 일방통행 차도는 분리대가 아니라 바깥쪽 보도에 세운다.
 for(const [i,{a,b,width,oneWay,source}] of streets.segments.entries()){
  const len=Math.hypot(a.x-b.x,a.z-b.z);
  if(source==="side"||len<=23||i%5)continue;
  const dx=(b.x-a.x)/len,dz=(b.z-a.z)/len,x=(a.x+b.x)/2,z=(a.z+b.z)/2,angle=Math.atan2(dx,dz);
  const side=oneWay?-1:1,w=side*(width/2+2.54),sx=x+dz*w,sz=z-dx*w;
  if(net.space(sx,sz)<.7)continue;
  box(0x53605e,sx,4.64,sz,.13,5.54,.13);
  box(0x61706b,sx-side*dz*.69,7.4,sz+side*dx*.69,1.53,.10,.13,angle);
  box(0xebdbb9,sx-side*dz*1.35,7.31,sz+side*dx*1.35,.54,.10,.34,angle);
 }
 const linkFrom=harborStops.find(p=>p.id==="park"),linkTo=parkRoad[4],trail=[];
 ribbon(trail,linkFrom,linkTo,3.1,1.906);flatMesh(scene,trail,0xbaaa8d);
 // 정류장 승강장은 올림 보도와 같은 높이로 깔고, 앞쪽에 노란 점자 블록을 둔다.
 for(const p of streets.platforms){
  const slab=(color,along,across,y,w,h,d)=>{const at=p.at(along,across);box(color,at.x,y,at.z,w,h,d,p.yaw,color!==0xc8a95d);};
  const middle=(p.from+p.to)/2,depth=p.to-p.from,base=landLevel-.08,centre=(p.back+p.front)/2,run=p.front-p.back;
  slab(0xcac2b4,centre,middle,(base+platformTop)/2,depth,platformTop-base,run);
  slab(0xc8a95d,centre,p.from+.33,platformTop+.006,.28,.014,run-.5);
  for(let k=Math.ceil(p.back+.5);k<p.front-.4;k++)slab(0xb8b0a4,k,middle+.04,platformTop+.003,depth-.21,.008,.025);
 }
 // Model shop entrances and masonry on the mapped building footprints.
 let idx=0;
 for(const [height,polygon] of geo.blocks){
  idx++;if(idx===104||idx-1===tavernBlockIndex||coastalRetailBlocks.has(idx-1)||polygon.length<3)continue;
  let best=null,len=0;
  polygon.forEach((a,i)=>{const b=polygon[(i+1)%polygon.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l>len){best=[a,b];len=l;}});
  if(len<6||len>66||height<3.8)continue;
  const [a,b]=best,x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,angle=Math.atan2(b[0]-a[0],b[1]-a[1]),nx=Math.cos(angle),nz=-Math.sin(angle);
  const cx=polygon.reduce((s,p)=>s+p[0],0)/polygon.length,cz=polygon.reduce((s,p)=>s+p[1],0)/polygon.length;
  const sign=Math.sign((x-cx)*nx+(z-cz)*nz)||1;
  const front=(color,dist,y,w,h,d)=>box(color,x+sign*nx*dist,y,z+sign*nz*dist,w,h,d,angle);
  front(0x8b847a,.05,2.07,.14,.44,len);
  front(0x536466,.13,3.06,.22,2.28,Math.min(3.4,len*.42));
  front(0x95b3ae,.25,3.25,.10,1.48,1.33);
  front([0x835750,0x667964,0x697c87,0xb28e65][idx%4],.42,4.52,.94,.18,Math.min(len-.3,8.4));
  front(0xc1b7a7,.08,height+1.77,.25,.22,len);
 }
 const streetMaterial=new T.MeshStandardMaterial({roughness:.88});
 const stopMaterial=groundMaterial("slab",[255,255,255],{roughness:.92});
 for(const [cell,instances] of batches){
  const mesh=new T.InstancedMesh(unit,cell.startsWith("stop/")?stopMaterial:streetMaterial,instances.length);
  instances.forEach(({matrix,color},i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint.setHex(color));});
  mesh.computeBoundingSphere();mesh.receiveShadow=true;scene.add(mesh);
 }
 // 연석과 올림 보도는 가까운 구획만 그린다. 멀리서는 같은 질감의 바탕 보도가 대신 보인다.
 const eye=new T.Vector3();
 return camera=>{
  if(!camera)return;
  scene.worldToLocal(eye.copy(camera.position));
  for(const cell of kerbs){
   const far=Math.hypot(cell.x-eye.x,cell.z-eye.z)>(cell.mesh.visible?560:520);
   if(far===cell.mesh.visible)cell.mesh.visible=!far;
  }
 };
}
