import {uses} from "./pohang-uses.js";
import {storefronts,ringId} from "./survey-frontages.js";
import {signCanvas} from "./scenery-sign.js";
import {sheen} from "./finish.js";
import * as T from "three";
import {edgeProfile,furnishing} from "./sculpted-surfaces.js";
import {cushion,turned} from "./model-profiles.js";
import {surfboard} from "./pohang-surfboard.js";
export {surfboard};
import {beachParasols} from "./coast-beach-seats.js";
import {cafeBackdrop} from "./pohang-cafe-site.js";
import {profileRows,sandCrest,seabedStops} from "./pohang-beach-profile.js";
import {buildBeachFront,plantedSpot} from "./pohang-beach-front.js";
import {buildBeachAmenities} from "./beach-amenities-model.js";
import {buildCoastalRetail} from "./coast-retail-model.js";
import {buildPohangStation,buildCoastMarket,buildWaterfrontCafe} from "./pohang-station-model.js";
import {buildTavernFront} from "./coast-tavern-model.js";
import {tavernBlockIndex,tavernEdge,tavernPoint} from "./coast-tavern-layout.js";
import {buildYeongildae,pavilionFinial} from "./pohang-pavilion-model.js";
import {buildFestivalBooth} from "./pohang-festival-site-model.js";
import {rodKiosk} from "./coast-rod-rental.js";
import {coastDetail,roundPropDetail} from "./pohang-prop-lod.js";

import {hill,hillFloor,parkRoad} from "./space-walk-layout.js";
import {makeTreeBuilder,treePalettes} from "./lowpoly-trees.js";
import {dressGround} from "./ground-texture.js";
import {inBounds,geo,shore,promenade,beachStop,boardRack,pier,pavilion,dock,mooring,segmentDistance} from "./pohang-layout.js";
const boxGeo=new T.BoxGeometry(),ovalGeo=new T.SphereGeometry(1,14,9),tubeGeo=new T.CylinderGeometry(1,1,1,12),coneGeo=new T.ConeGeometry(1,1,12),mats=new Map();
function mat(color){if(!mats.has(color))mats.set(color,new T.MeshStandardMaterial({color,roughness:.76}));return mats.get(color);}
export function part(parent,g,color,x,y,z,w,h,d){
 if(g===boxGeo&&furnishing(w,h,d))g=edgeProfile(T);
 const mesh=new T.Mesh(g,typeof color==="object"?color:mat(color));mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);return mesh;
}
const box=(...a)=>part(a[0],boxGeo,...a.slice(1)),oval=(...a)=>part(a[0],ovalGeo,...a.slice(1)),post=(...a)=>part(a[0],tubeGeo,...a.slice(1));
function rod(parent,a,b,r,color){
 const va=new T.Vector3(...a),vb=new T.Vector3(...b),m=post(parent,color,...va.clone().lerp(vb,.5).toArray(),r,va.distanceTo(vb),r);
 m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),vb.sub(va).normalize());return m;
}
function sign(parent,text,x,y,z,w,h,background="#184748",angle=0){
 const c=signCanvas(text,w,h,{background});
 const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;
 const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tx}));m.position.set(x,y,z);m.rotation.y=angle;parent.add(m);
 const rear=m.clone();rear.rotation.y+=Math.PI;rear.translateZ(.013);parent.add(rear);return m;
}
function buildRodKiosk(root){
 const shop=new T.Group();shop.name="영일대 낚싯대 대여소";
 shop.position.set(rodKiosk.x,1.89,rodKiosk.z);root.add(shop);
 const navy=0x284754,blue=0x3988a6,cream=0xf1dbac,wood=0xc18e5d,coral=0xee7652;
 // Front faces the promenade; the rod display is visible from the surfboard rack as well.
 box(shop,0xacaaa0,0,.055,0,2.18,.11,4.18);
 box(shop,cream,1.01,1.20,0,.13,2.27,4.12);
 for(const along of [-1.98,1.98]){
  for(const across of [-.99,.99])box(shop,navy,across,1.32,along,.085,2.52,.085);
  box(shop,blue,.07,.49,along,1.95,.76,.10);
 }
 box(shop,blue,-.80,.56,-.09,.57,.90,3.84);
 box(shop,wood,-.79,1.055,-.09,.66,.105,3.98);
 for(let i=0;i<13;i++)box(shop,navy,-1.095,.52,-1.82+i*.28,.014,.66,.025);
 // Put the sign on the fascia and keep the rental rods underneath in plain sight.
 for(let i=0;i<9;i++){
  const color=i%2?0xece4cd:0x67b5c6,along=(i-4)*.49;
  box(shop,color,-.02,2.63,along,2.44,.11,.49).rotation.z=.075;
  box(shop,color,-1.22,2.45,along,.08,.21,.49);
 }
 box(shop,navy,-1.25,2.26,0,.075,.44,2.75);
 sign(shop,"낚싯대 대여소",-1.294,2.26,0,2.64,.39,"#245463",-Math.PI/2);
 // Angling rods with contrasting cork handles, reel spools and coloured tips.
 box(shop,wood,-.68,1.17,-.91,.29,.15,1.66);
 box(shop,navy,-.50,1.59,-.86,.11,.065,1.68);
 for(let i=0;i<5;i++){
  const p=-1.67+i*.31,tip=p+.28+i*.07;
  rod(shop,[-.69,1.24,p],[-.59,1.58,p+.09],.036,0xd9a65f);
  rod(shop,[-.59,1.58,p+.09],[-.30,2.23,tip],.023,i%2?navy:blue);
  rod(shop,[-.30,2.23,tip],[-.23,2.40,tip+.08],.014,coral);
  const spool=post(shop,navy,-.68,1.49,p+.03,.075,.12,.075);spool.rotation.z=Math.PI/2;
  const hub=post(shop,cream,-.75,1.49,p+.03,.038,.035,.038);hub.rotation.z=Math.PI/2;
 }
 // Float and tackle display on the clear half of the back wall.
 for(let i=0;i<3;i++){
  const p=.26+i*.46;
  rod(shop,[.87,2.05,p],[.87,1.63,p],.012,navy);
  oval(shop,cream,.87,1.57,p,.051,.105,.051);
  oval(shop,coral,.87,1.65,p,.047,.067,.047);
 }
}
// map 을 주면 7 m 마다 되풀이되는 무늬를 입힌다. 땅은 그림자를 받기만 한다.
function ribbon(parent,a,b,color,map){
 const v=[],uv=[],ix=[];for(let i=0;i<a.length;i++){v.push(...a[i],...b[i]);uv.push(a[i][0]/7,a[i][2]/7,b[i][0]/7,b[i][2]/7);if(i){const n=2*i;ix.push(n-2,n-1,n,n-1,n+1,n);}}
 const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();
 if(map)g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
 const m=new T.Mesh(g,new T.MeshStandardMaterial({color,map:map??null,side:T.DoubleSide,roughness:map?1:.9}));
 m.userData.ground=true;m.receiveShadow=true;parent.add(m);return m;
}
function street(parent,a,b,w,h,y,color){
 const len=Math.hypot(a.x-b.x,a.z-b.z),m=box(parent,color,(a.x+b.x)/2,y,(a.z+b.z)/2,w,h,len+.06);m.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);return m;
}
function consolidate(root,paving,detail){
 root.updateMatrixWorld(true);
 const groups=new Map(),palette=new Set(mats.values()),white=mat(0xffffff);
 // These meshes all use unit local bounds. Keep every seat and post, but
 // simplify subpixel carving on distant café furniture and bridge caps.
 const lathe=new T.CylinderGeometry(.49,.49,1,7);
 const shapes=new Map([[edgeProfile(T),boxGeo],[cushion(T),boxGeo],[cushion(T,"pad"),boxGeo],
  [turned(T),lathe],[turned(T,"foot"),lathe],[turned(T,"table"),lathe],[pavilionFinial,new T.SphereGeometry(1,6,4)]]);
 root.traverse(o=>{
  if(!o.isMesh||o.isInstancedMesh)return;
  // 다른 도시처럼 건물과 시설물이 해 그림자를 드리우고 받는다. 얇은 바닥판과 땅은 받기만 한다.
  if(o.material.isMeshStandardMaterial&&!o.material.transparent&&!o.userData.ground){
   const g=o.geometry,m=o.matrixWorld.elements;
   if(!g.boundingBox)g.computeBoundingBox();
   const tall=(g.boundingBox.max.y-g.boundingBox.min.y)*Math.hypot(m[4],m[5],m[6]);
   o.receiveShadow=true;
   o.castShadow=tall>.3&&(g.index?.count??g.attributes.position.count)<450000;
  }
  // Record horizontal paving, pier boards and low sills before batching
  // replaces each local transform with an instance matrix.
  if(paving&&(o.geometry===boxGeo||o.geometry.userData.bevel)){
   const m=o.matrixWorld.elements;
   if(Math.abs(m[1])+Math.abs(m[9])<.002&&Math.abs(m[5])<.18&&
      Math.hypot(m[0],m[2])>.19&&Math.hypot(m[8],m[10])>.19)
    paving.mesh(boxGeo,o.matrixWorld);
  }
  if(o.material.map||o.geometry.type==="BufferGeometry"&&
      !o.geometry.userData.sharedProfile&&!o.geometry.userData.bevel)return;
  // The scenery palette only varies in color. Keep the exact tint per part, and
  // let the frustum discard whole blocks of buildings, railings and lamps.
  const world=o.matrixWorld.elements;
  const finish=palette.has(o.material)?Math.floor(world[12]/180)+","+Math.floor(world[14]/180):o.material.uuid;
  const key=o.geometry.uuid+"/"+finish+"/"+o.renderOrder+"/"+o.castShadow+"/"+o.receiveShadow;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(o);
 });
 for(const meshes of groups.values()){
  if(meshes.length<3)continue;
  const first=meshes[0],tinted=palette.has(first.material);
  const batch=new T.InstancedMesh(first.geometry,tinted?white:first.material,meshes.length);
  batch.renderOrder=first.renderOrder;batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;
  meshes.forEach((o,i)=>{
   batch.setMatrixAt(i,o.matrixWorld);
   if(tinted)batch.setColorAt(i,o.material.color);
   o.removeFromParent();
  });
  root.add(batch);
  const far=shapes.get(first.geometry);
  if(far)detail.shape(batch,far,.25);
 }
}
function facades(root,detail){
 const shops=storefronts(T,root,x=>x,z=>z,()=>1.85,(x,z)=>inBounds({x,z}));
 const protectedLots=new Set([103,251,274,282,377,tavernBlockIndex].map(i=>geo.blocks[i]));
 const aluminum=new T.Color(0x43525c),cap=new T.Color(0xe9decf),sill=new T.Color(0x807d74);
 const panes=[0x47636f,0x7c999d,0x526977,0x62818a].map(hex=>new T.Color(hex));
 const chunks=new Map();
 for(const block of [...geo.blocks,cafeBackdrop]){const ring=block[1];
  const cx=ring.reduce((v,p)=>v+p[0],0)/ring.length,cz=ring.reduce((v,p)=>v+p[1],0)/ring.length;
  if(Math.hypot(cx-pavilion.x,cz-pavilion.z)<32||cx>shore(cz)-.5)continue;
  if(!protectedLots.has(block))shops.add(ring,uses[ringId(ring)],block[0]);
  const key=Math.floor(ring[0][0]/250)+","+Math.floor(ring[0][1]/250);
  if(!chunks.has(key))chunks.set(key,[]);chunks.get(key).push(block);}
 shops.finish();
 const surface=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide});
 // 창(푸른 기가 도는 칸)에는 그날의 하늘이 비친다. 벽과 창턱은 그대로 둔다.
 sheen(surface,{front:.24,ripple:.04,gloss:.14,depth:.82,mask:"sheenMask=smoothstep(1.4,1.62,vColor.b/max(vColor.r,.001));"});
 for(const blocks of chunks.values()){
 const pos=[],colors=[],main=[],trim=[];const palette=[0xd8c6aa,0xecdfd1,0xabb9bc,0xae9e91,0xbbb9a9].map(n=>new T.Color(n)),glass=new T.Color(0x526f79);
 // Keep four independent corners per planar quad for hard edges. Group
 // only the recessed window trim at the end of the same index buffer.
 function face(points,col,indices=main){
  const n=pos.length/3;
  for(const p of points){pos.push(...p);colors.push(col.r,col.g,col.b);}
  indices.push(n,n+1,n+2);
  if(points.length===4)indices.push(n,n+2,n+3);
 }
 function quad(a,b,c,d,col,indices){face([a,b,c,d],col,indices);}
 for(let j=0;j<blocks.length;j++){
  const [h,ring,levels]=blocks[j];if(ring.length<3)continue;const col=palette[j%5],top=1.85+h;
  const vs=ring.map(([x,z])=>new T.Vector2(x,z));
  const outward=T.ShapeUtils.isClockWise(vs)?-1:1;
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(vs,[]))face([[vs[a].x,top,vs[a].y],[vs[b].x,top,vs[b].y],[vs[c].x,top,vs[c].y]],col);
  for(let i=0;i<ring.length;i++){const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length];const groundOpening=ring===geo.blocks[tavernBlockIndex][1]&&i===tavernEdge;const baseHeight=groundOpening?5.68:1.84;quad([x,baseHeight,z],[u,baseHeight,v],[u,top,v],[x,top,z],col);
   const len=Math.hypot(u-x,v-z);if(len<3)continue;const n=Math.min(18,Math.max(1,Math.floor(len/3.7)));
   const N=outward*(v-z)/len,M=outward*(x-u)/len;
   const at=(t,y,offset)=>[x+(u-x)*t+N*offset,y,z+(v-z)*t+M*offset];
   // Continuous flashing along the roof and recessed lower-storey reveals.
   const frontage=Math.abs(x-shore(z))<170&&z>-1000&&z<420;
   if(frontage){
    quad(at(0,top-.14,.019),at(1,top-.14,.019),at(1,top,.13),at(0,top,.13),cap);
    quad(at(0,top,.13),at(1,top,.13),at(1,top,0),at(0,top,0),sill);
   }
   const pitch=levels?h/levels:3.35;
   for(let y=groundOpening?6.65:levels?1.85+pitch*.34:3.3;y+1.45<top;y+=pitch)for(let k=0;k<n;k++){
    const a=(k+.14)/n,b=(k+.84)/n,X=x+outward*(v-z)/len*.035,Z=z+outward*(x-u)/len*.035;
    quad([X+(u-x)*a,y,Z+(v-z)*a],[X+(u-x)*b,y,Z+(v-z)*b],[X+(u-x)*b,y+1.45,Z+(v-z)*b],[X+(u-x)*a,y+1.45,Z+(v-z)*a],frontage?panes[(j+i+k)%4]:glass);
    if(frontage&&y<10){
      const mid=(a+b)*.5;
      quad(at(a,y,.05),at(b,y,.05),at(b,y,.216),at(a,y,.216),cap,trim);
      quad(at(a,y,.216),at(b,y,.216),at(b,y-.11,.192),at(a,y-.11,.192),sill,trim);
      quad(at(mid,y,.051),at(mid+.067/len,y,.051),at(mid+.067/len,y+1.45,.051),at(mid,y+1.45,.051),aluminum,trim);
      for(const t of [a,b])quad(at(t,y,.038),at(t,y,.154),at(t,y+1.45,.154),at(t,y+1.45,.038),col,trim);
    }
   }
  }
 }
 const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pos,3));g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
 g.setIndex(main.concat(trim));g.computeVertexNormals();
 if(trim.length)detail.trim(g,main.length,.22);
 root.add(new T.Mesh(g,surface));
 }
}
export function buildCoast(scene,paving,crowns){
 const root=new T.Group();scene.add(root);const zList=[...new Set([...Array.from({length:171},(_,i)=>-3700+i*32),...profileRows,...geo.beach.map(p=>p[1]),...geo.pier.map(p=>p[1])])].sort((a,b)=>a-b);
 const row=(x,y)=>zList.map(z=>[x(z),y,z]);
 // 뭍의 풀밭과 모래밭은 모든 도시가 함께 쓰는 땅 질감을 입는다.
 const land=ribbon(root,row(()=>-6100,1.85),row(z=>promenade(z)+4,1.85),0xa3ae8f);
 land.material.roughness=1;dressGround(land.material,"meadow");
 land.material.userData.seasonFoliage="ground";
 const sand=ribbon(root,zList.map(z=>[promenade(z)+4,sandCrest(z),z]),row(z=>shore(z),-.18),0xc4ab83);
 sand.material.onBeforeCompile=shader=>{
  shader.vertexShader="varying vec3 beachPos;\n"+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nbeachPos=position;");
  shader.fragmentShader="varying vec3 beachPos;\n"+shader.fragmentShader.replace("#include <color_fragment>",`#include <color_fragment>
   float wet=1.-smoothstep(-.10,.52,beachPos.y+.052*sin(beachPos.z*.14)+.037*sin(beachPos.z*.51));
   diffuseColor.rgb*=mix(vec3(1.03,.98,.90),vec3(.52,.56,.51),wet);`);
 };
 // 모래알과 바람결은 땅 질감이 그린다. 물가의 젖은 빛은 위에서 그대로 곱한다.
 dressGround(sand.material,"sand");
 // Continuous seabed colour through the wading zone; the water transmits these colours.
 const bedStops=seabedStops;
 const verts=[],tints=[],faces=[];
 for(let j=0;j<zList.length;j++)for(let i=0;i<bedStops.length;i++){
  const [off,h,color]=bedStops[i],z=zList[j],c=new T.Color(color);
  verts.push(shore(z)+off,h,z);tints.push(c.r,c.g,c.b);
  if(i&&j){const n=j*bedStops.length+i,m=n-bedStops.length;faces.push(n-1,n,m,n-1,m,m-1);}
 }
 const bed=new T.BufferGeometry();bed.setAttribute("position",new T.Float32BufferAttribute(verts,3));bed.setAttribute("color",new T.Float32BufferAttribute(tints,3));
 bed.setIndex(faces);bed.computeVertexNormals();root.add(new T.Mesh(bed,new T.MeshStandardMaterial({vertexColors:true,roughness:.94,side:T.DoubleSide})));
 buildBeachFront(root,zList,{box,post});
 const detail=coastDetail(root);
 facades(root,detail);
 let seed=9423;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 // One park and four promenade groves, instead of one kilometre-spanning
 // bounding sphere per shade. Tints and leaf detail stay on the instances.
 const groves=new Map(),crownLods=new Map();
 let groundY=1.85,grove;
 const trees=makeTreeBuilder(T,root,{onDeciduous:(x,z,h)=>crowns?.add(x,z,h,groundY),rand:random,clearance:{meshFits:()=>true,trim:()=>true},
  registerCrownLod:(near,far)=>crownLods.set(near,far),
  snapshotPart(mesh){
   const kind=mesh.material.userData.seasonFoliage??"";
   const key=grove+"/"+mesh.geometry.uuid+"/"+kind;
   if(!groves.has(key))groves.set(key,{kind,geometry:mesh.geometry,matrices:[],colors:[]});
   const batch=groves.get(key);
   mesh.position.y+=groundY;mesh.updateMatrix();
   batch.matrices.push(mesh.matrix.clone());batch.colors.push(mesh.material.color);
  }});
 for(let z=-814;z<268;z+=32){
  const site=plantedSpot(z);if(!site||Math.abs(z+805)<6)continue;const {x}=site;
  grove=Math.floor(z/320);
  trees.grow(x,z,{height:4.8+random()*1.8,spread:3.9+random()*1.5,palette:treePalettes.pine,style:random()<.6?"cloud":"branchy"});
 }
 // Terraced woodland frames the open central clearing and the coastal footpath.
 grove="park";
 for(let i=0;i<92;i++){
  const angle=i*2.39996,r=43+random()*86,x=hill.x+Math.cos(angle)*r,z=hill.z+Math.sin(angle)*r*.69;
  if(Math.abs(x-hill.x)<34&&Math.abs(z-hill.z)<33)continue;
  if(parkRoad.some((p,j)=>j&&segmentDistance({x,z},parkRoad[j-1],p)<9))continue;
  groundY=hillFloor({x,z})-.07;
  trees.grow(x,z,{height:3.5+random()*4.7,spread:3.0+random()*3.4,palette:i%3?treePalettes.pine:treePalettes.maple,style:i%3?"cloud":"branchy"});
 }
 for(const {geometry,matrices,colors,kind} of groves.values()){
  const material=trees.facet(0xffffff,kind);
  const batch=new T.InstancedMesh(geometry,material,matrices.length);
  for(let i=0;i<matrices.length;i++){batch.setMatrixAt(i,matrices[i]);batch.setColorAt(i,colors[i]);}
  batch.castShadow=batch.receiveShadow=true;
  root.add(batch);
  const far=crownLods.get(geometry);if(far)detail.shape(batch,far,.34);
 }
 const architecture={box,post,oval,rod,sign,street};
 const updateRinses=buildBeachAmenities(root,architecture);
 buildCoastalRetail(root,architecture);
 buildPohangStation(root,architecture);buildWaterfrontCafe(root,architecture);buildCoastMarket(root,architecture);buildFestivalBooth(root,architecture);
 const pavilionLights=buildYeongildae(root,architecture);
 street(root,{x:promenade(dock.z),z:dock.z},dock,4.4,.45,1.62,0xa07b57);
 for(let x=promenade(dock.z)+2;x<=dock.x;x+=5)for(const z of [dock.z-1.8,dock.z+1.8])post(root,0x64594b,x,.52,z,.15,2.7,.15);
 for(let i=0;i<5;i++){const s=surfboard(i);s.position.set(boardRack.x+i*.56,3.04,boardRack.z);s.rotation.x=1.36;root.add(s);}
 buildTavernFront(root,architecture);
 buildRodKiosk(root);
 const chairCount=beachParasols.reduce((n,p)=>n+p.chairs.length,0);
 const seatPads=new T.InstancedMesh(boxGeo,mat(0xe2c99b),chairCount);
 const seatBacks=new T.InstancedMesh(boxGeo,mat(0xc6ad81),chairCount);
 const seatLegs=new T.InstancedMesh(boxGeo,mat(0x826d54),chairCount*4);
 const chairPart=new T.Object3D();
 function placeChairPart(mesh,index,x,y,z,w,h,d,tilt=0){
  chairPart.position.set(x,y,z);chairPart.scale.set(w,h,d);chairPart.rotation.z=tilt;
  chairPart.updateMatrix();mesh.setMatrixAt(index,chairPart.matrix);
 }
 let chairIndex=0,legIndex=0;
 const canopyPositions=[],canopyColors=[];
 for(const {index:i,x,z,floor:base,chairs} of beachParasols){
  post(root,0x80654d,x,base+1.24,z,.042,2.48,.042);
  const shades=[0xdca674,0x759c95,0xd58475],edge=i%3;
  for(let k=0;k<10;k++){
   const a=k*Math.PI/5,b=(k+1)*Math.PI/5,r=1.74,va=[x,base+2.74,z,x+Math.sin(a)*r,base+2.2,z+Math.cos(a)*r,x+Math.sin(b)*r,base+2.2,z+Math.cos(b)*r];
   canopyPositions.push(...va);
   const color=mat(k%2?shades[edge]:0xe8d8b7).color;
   for(let corner=0;corner<3;corner++)canopyColors.push(color.r,color.g,color.b);
  }
  post(root,0xaf825b,x,base+.65,z,.58,.075,.58);
  for(const {x:cx,z:cz,floor,top} of chairs){
   placeChairPart(seatPads,chairIndex,cx,top-.045,cz,.61,.09,.59);
   placeChairPart(seatBacks,chairIndex++,cx-.31,top+.24,cz,.085,.57,.59,.13);
   for(const side of [-1,1])for(const end of [-1,1]){
    placeChairPart(seatLegs,legIndex++,cx+.23*end,floor+.225,cz+.24*side,.045,.48,.045,end*.11);
   }
  }
  post(root,0x87b8b5,x+.19,base+.78,z+.16,.051,.17,.051);
 }
 root.add(seatPads,seatBacks,seatLegs);
 const canopies=new T.BufferGeometry();
 canopies.setAttribute("position",new T.Float32BufferAttribute(canopyPositions,3));
 canopies.setAttribute("color",new T.Float32BufferAttribute(canopyColors,3));
 canopies.computeVertexNormals();
 root.add(new T.Mesh(canopies,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.76})));
 // Industrial silhouette across the bay, seen behind the moving water.
 for(let i=0;i<33;i++){const x=440+i*28,z=680+Math.sin(i)*29;
  box(root,i%3?0x8d9b9d:0xb1a29a,x,6,z,18+i%7,12+i%9,17);post(root,0x8d8281,x+8,15+i%9,z,1.2,34+i%14,1.2);post(root,0xc99579,x+8,28+i%9,z,1.23,3,1.23);}
 consolidate(root,paving,detail);
 const updateRoundProps=roundPropDetail(root,tubeGeo,ovalGeo);
 const lamps=[],colors=[];
 const dot=(x,y,z,c)=>{lamps.push(x,y,z);const col=new T.Color(c);colors.push(col.r,col.g,col.b);};
 for(let z=-814;z<268;z+=96){const site=plantedSpot(z);if(site)dot(site.x+1.27,6.09,z,0xffda96);}
 for(let i=-3;i<=3;i++){const p=tavernPoint(i,3.65);dot(p.x,4.64,p.z,0xffce80);}
 for(let i=0;i<130;i++)dot(360+i*8.6,3+(i%6===0?17:0),680+Math.sin(i)*25,i%8?0xffd28b:0xd69173);
 const lp=new T.BufferGeometry();lp.setAttribute("position",new T.Float32BufferAttribute(lamps,3));lp.setAttribute("color",new T.Float32BufferAttribute(colors,3));
 const disk=document.createElement("canvas");disk.width=disk.height=32;const ctx=disk.getContext("2d"),fade=ctx.createRadialGradient(16,16,0,16,16,16);
 fade.addColorStop(0,"#fff");fade.addColorStop(.18,"rgba(255,245,224,.8)");fade.addColorStop(1,"rgba(255,238,200,0)");ctx.fillStyle=fade;ctx.fillRect(0,0,32,32);
 const lightMat=new T.PointsMaterial({map:new T.CanvasTexture(disk),size:.52,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
 scene.add(new T.Points(lp,lightMat));return (night,players=[],clock=0,camera,height)=>{lightMat.opacity=.08+night*.92;pavilionLights(night);updateRinses(players,clock);updateRoundProps(camera);detail.update(camera,height);};
}
export function busModel(){
 const g=new T.Group();box(g,0x317b96,0,1.35,0,2.65,2.3,9);
 box(g,0xf2e8cf,0,2.72,0,2.7,.31,9.06);
 for(const s of [-1,1]){for(let k=0;k<7;k++)box(g,0x53808c,s*1.335,1.92,-3.72+k*1.22,.035,.97,1.03);
  for(const z of [-2.85,2.85]){const m=post(g,0x303a3c,s*1.25,.53,z,.48,.32,.48);m.rotation.z=Math.PI/2;}}
 box(g,0x587e88,0,1.88,4.51,2.36,1.02,.04);sign(g,"포항역 ↔ 영일대",0,2.53,4.54,2.11,.3);
 for(const s of [-1,1])box(g,0xffe9ae,.93*s,.78,4.52,.4,.15,.05);return g;
}
export {makeCruise as cruiseModel} from "./pohang-cruise.js";
