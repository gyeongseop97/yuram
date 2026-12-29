import {signCanvas} from "./scenery-sign.js";
import {paintMaterial} from "./road-paint.js";
import * as T from "three";
import {edgeProfile,furnishing} from "./sculpted-surfaces.js";
import {timberMaterial} from "./timber-material.js";
import {wetAsphalt,asphaltMap,pavingMeters} from "./daegu-paving-materials.js";
import {dressGround} from "./ground-texture.js";

// Each spatial batch keeps its instance transforms, colours, material and bounds.
// Only the shared triangle mesh changes. Ranges are measured at the default 57° FOV.
const geometryLevels=new WeakMap();
// Most blocks fit one draw. Only a block crossing the close-up boundary needs
// a second draw, or a single nearby roof would promote an entire street.
const roofTails=new WeakMap();
function allRoofs(mesh){
 const tail=roofTails.get(mesh);
 if(tail?.visible){mesh.count+=tail.count;tail.visible=false;}
 return tail;
}
function swapRows(attribute,i,j){
 const a=attribute.array,size=attribute.itemSize;
 for(let p=i*size,q=j*size;p<(i+1)*size;p++,q++){
  const v=a[p];a[p]=a[q];a[q]=v;
 }
}
function roofDetail(mesh,levels,eye,range,far){
 const wasNear=mesh.geometry===levels.near?mesh.count:0;
 let tail=allRoofs(mesh);
 if(far||mesh.count===1){mesh.geometry=far?levels.far:levels.near;return;}
 const m=mesh.instanceMatrix.array,colors=mesh.instanceColor.array;
 let near=0,changed=false;
 for(let i=0;i<mesh.count;i++){
  const j=i*16,dx=m[j+12]-eye.x,dy=m[j+13]-eye.y,dz=m[j+14]-eye.z;
  // Include the farthest corner and retain the usual LOD hysteresis.
  const extent=Math.sqrt((m[j]**2+m[j+2]**2+m[j+8]**2+m[j+10]**2)*.25+m[j+5]**2*1.3);
  if(dx*dx+dy*dy+dz*dz>(extent+range*(i<wasNear?1:.86))**2)continue;
  if(near!==i){
   swapRows(mesh.instanceMatrix,near,i);swapRows(mesh.instanceColor,near,i);changed=true;
  }
  near++;
 }
 // Keep all transforms in the parent buffer, with the near rows first. A
 // streaming append can always restore the full count without a readback.
 if(changed){
  // A queued append uploads only the suffix. Reordering can also alter rows
  // that were already on the GPU, so upload the whole buffer on a swap.
  mesh.instanceMatrix.clearUpdateRanges();mesh.instanceColor.clearUpdateRanges();
  mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
 }
 mesh.geometry=near?levels.near:levels.far;
 if(!near||near===mesh.count)return;
 const count=mesh.count-near;
 if(!tail||tail.instanceMatrix.count<count){
  if(tail){mesh.remove(tail);tail.dispose();}
  tail=new T.InstancedMesh(levels.far,mesh.material,mesh.instanceMatrix.count);
  tail.instanceColor=new T.InstancedBufferAttribute(new Float32Array(mesh.instanceColor.array.length),3);
  tail.layers=mesh.layers;tail.castShadow=mesh.castShadow;tail.receiveShadow=mesh.receiveShadow;
  tail.matrixAutoUpdate=false;mesh.add(tail);roofTails.set(mesh,tail);changed=true;
 }
 if(changed||wasNear!==near||tail.count!==count){
  tail.instanceMatrix.array.set(m.subarray(near*16,mesh.count*16));
  tail.instanceColor.array.set(colors.subarray(near*3,mesh.count*3));
  tail.instanceMatrix.needsUpdate=true;tail.instanceColor.needsUpdate=true;
  tail.count=count;tail.computeBoundingSphere();
 }
 mesh.count=near;tail.visible=true;
}
export function registerDistrictLod(near,far,range){
 const levels={near,far,range};
 geometryLevels.set(near,levels);geometryLevels.set(far,levels);
}
export function updateDistrictBatches(root,camera,zoomScale,detail=1,batches=root.children){
 const eye=camera.position;
 for(const mesh of batches){
  const range=mesh.userData.viewRange;
  if(!Number.isFinite(range))continue;
  const sphere=mesh.boundingSphere??mesh.geometry.boundingSphere;
  const dx=sphere.center.x-eye.x,dz=sphere.center.z-eye.z;
  mesh.visible=dx*dx+dz*dz<(sphere.radius+range*detail)**2;
  if(!mesh.visible)continue;
  const levels=geometryLevels.get(mesh.geometry);
  if(!levels)continue;
  // The whole cell must be distant, including the nearest crown or roof edge.
  const limit=sphere.radius+levels.range*zoomScale*detail*(mesh.geometry===levels.far ? .86 : 1);
  const far=dx*dx+dz*dz+(sphere.center.y-eye.y)**2>limit*limit;
  if(levels.near.userData.districtRoof)roofDetail(mesh,levels,eye,levels.range*zoomScale*detail,far);
  else mesh.geometry=far?levels.far:levels.near;
 }
}

export function randomSeed(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
export function localFrame(x,z,yaw=0){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 return (across,along)=>({x:x+across*c+along*s,z:z-across*s+along*c});
}

// Static pieces share both geometry and material. Small spatial batches let the
// renderer discard entire streets, including the distant KTX forecourt.
export function districtMeshes(root,{lod=false,streaming=false,pavingIndex=null}={}){
 const cells=new Map(),o=new T.Object3D(),up=new T.Vector3(0,1,0),treeMaterials=new Map();
 const published=streaming?new Map():null;
 const tint=new T.Color(),beamDirection=new T.Vector3(),beamRotation=new T.Quaternion();
 const materials=new Map(),labels=new Map(),box=new T.BoxGeometry(),post=new T.CylinderGeometry(.5,.5,1,10);
 const rounded=edgeProfile(T);
 // A distant bevel must not share its LOD identity with ordinary flat panels.
 // Otherwise approaching a street also bevels every paving slab and wall beam.
 if(lod)registerDistrictLod(rounded,new T.BoxGeometry(),70);
 const oval=new T.IcosahedronGeometry(1,1),plane=new T.PlaneGeometry(),rough=new T.MeshStandardMaterial({roughness:.86,side:T.DoubleSide});
 if(lod){
  registerDistrictLod(post,new T.CylinderGeometry(.5,.5,1,6),110);
  registerDistrictLod(oval,new T.IcosahedronGeometry(1,0),120);
 }
 function cell(x,z){
  const key=Math.floor(x/90)+","+Math.floor(z/90);
  let value=cells.get(key);
  if(!value){value={batches:new Map(),surfaces:new Map()};cells.set(key,value);}
  return value;
 }
 // Objects standing on a raised footway are built at street level, then lifted as a whole.
 let binding;
 function bindInstances(callback,build){
  const prior=binding;binding=callback;
  try{return build();}finally{binding=prior;}
 }
 let lift=0;
 function lifted(height,build){
  const before=lift;lift=before+height;
  try{return build();}finally{lift=before;}
 }
 function add(geo,mat,color,x,y,z,w,h,d,yaw=0,pitch=0,roll=0,quaternion){
  const batches=cell(x,z).batches,key=geo.id+"/"+mat.id;
  let b=batches.get(key);
  if(!b){b={geo,mat,matrices:[],colors:[]};batches.set(key,b);}
  o.position.set(x,y+lift,z);o.scale.set(w,h,d);
  if(quaternion)o.quaternion.copy(quaternion);else o.rotation.set(pitch,yaw,roll,"YXZ");
  o.updateMatrix();
  if(pavingIndex&&geo===box&&h<.17&&w>.2&&d>.2&&Math.abs(pitch)+Math.abs(roll)<.1)
    pavingIndex.mesh(geo,o.matrix);
  if(binding)(b.bindings??=[]).push([b.matrices.length/16,binding]);
  o.matrix.toArray(b.matrices,b.matrices.length);
  tint.set(color).toArray(b.colors,b.colors.length);
 }
 const piece=(x,y,z,w,h,d,color,yaw=0,pitch=0,roll=0)=>add(furnishing(w,h,d)?rounded:box,rough,color,x,y,z,w,h,d,yaw,pitch,roll);
 const column=(x,y,z,w,h,d,color)=>add(post,rough,color,x,y,z,w,h,d);
 const crown=(x,y,z,w,h,d,color,yaw=0)=>add(oval,rough,color,x,y,z,w,h,d,yaw);
 const geo=(geometry,x,y,z,w,h,d,color,yaw=0,mat=rough)=>add(geometry,mat,color,x,y,z,w,h,d,yaw);
 function staticModel(group){
  const p=new T.Vector3(),s=new T.Vector3(),q=new T.Quaternion();
  group.updateMatrixWorld(true);
  group.traverse(mesh=>{
   if(!mesh.isMesh)return;
   mesh.matrixWorld.decompose(p,q,s);
   add(mesh.geometry,mesh.material,0xffffff,p.x,p.y,p.z,s.x,s.y,s.z,0,0,0,q);
  });
 }
 function treePart(mesh){
  const material=mesh.material,key=material.userData.seasonFoliage??"trunk";
  if(!treeMaterials.has(key)){
   const shared=material.clone();shared.color.set(0xffffff);treeMaterials.set(key,shared);
  }
  const {position:p,scale:s}=mesh;
  add(mesh.geometry,treeMaterials.get(key),material.color,p.x,p.y,p.z,s.x,s.y,s.z,0,0,0,mesh.quaternion);
 }
 function beam(a,b,r,color){
  const v=beamDirection.set(b.x-a.x,b.y-a.y,b.z-a.z),len=v.length();
  if(len<.002)return;
  const q=beamRotation.setFromUnitVectors(up,v.multiplyScalar(1/len));
  add(post,rough,color,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,r*2,len,r*2,0,0,0,q);
 }
 // A shared world-aligned texture prevents seams where two paved paths meet.
 function paving(kind){
  if(materials.has(kind))return materials.get(kind);
  if(kind==="timber"){
   const mat=timberMaterial(T).clone();
   mat.vertexColors=true;materials.set(kind,mat);return mat;
  }
  // 차도는 모든 도시가 함께 쓰는 아스팔트 그림을 쓴다.
  if(kind==="asphalt"){
   const mat=wetAsphalt(new T.MeshStandardMaterial({vertexColors:true,map:asphaltMap(),roughness:.95,side:T.DoubleSide}));
   materials.set(kind,mat);return mat;
  }
  // 차선·횡단보도는 모든 도시가 함께 쓰는 노면 도료다: 두께 없이 바닥에 붙고 군데군데 닳는다.
  if(kind==="paint"){
   const mat=paintMaterial(0xffffff,{vertexColors:true,side:T.DoubleSide});
   materials.set(kind,mat);return mat;
  }
  // 인도·골목의 판석, 풀밭, 흙길은 모든 도시가 함께 쓰는 땅 질감을 입는다(ground-texture.js).
  // 색은 꼭짓점 색에서 오고, 질감은 땅의 좌표를 따라 깔려서 길이 만나는 자리에도 이음매가 없다.
  if(kind==="pavers"){materials.set(kind,paving("walk"));return materials.get(kind);}
  const laid={walk:"slab",grass:"lawn",dirt:"earth"}[kind]??"earth";
  const mat=dressGround(new T.MeshStandardMaterial({vertexColors:true,roughness:laid==="slab"?.92:1,side:T.DoubleSide}),laid);
  if(kind==="grass")mat.userData.seasonFoliage="ground";
  materials.set(kind,mat);return mat;
 }
 const plain=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.90}),walkTone=new T.Color(.546,.515,.462);
 function face(vertices,indices,color,kind,uv){
  if(vertices.length===0)return;
  if(pavingIndex&&(kind||vertices[0][1]<.2))pavingIndex.face(vertices,indices);
  const mat=kind?paving(kind):plain,store=cell(vertices[0][0],vertices[0][2]).surfaces;
  // Coplanar road and sidewalk polygons must not write into the sun's depth map.
  const shadow=vertices.some(v=>v[1]>.20),key=mat.id+":"+shadow;
  let b=store.get(key);
  if(!b){b={mat,shadow,pos:[],uv:[],col:[],idx:[]};store.set(key,b);}
  const off=b.pos.length/3,unit=kind==="asphalt"?pavingMeters.street:kind==="walk"||kind==="pavers"?pavingMeters.walk:3.8;
  tint.set(color);
  // 예전 그림들은 저마다 밝기가 달랐다(화강석 견본은 어둡고, 풀·흙 그림은 흰색보다 조금 어두웠다).
  // 새 질감은 평균이 1 이므로, 그 밝기를 색에 곱해 면마다 보이던 색을 그대로 지킨다.
  if(kind==="pavers")tint.multiplyScalar(1.45);
  if(kind==="walk"||kind==="pavers")tint.multiply(walkTone);
  else if(kind==="grass")tint.multiplyScalar(.80);
  else if(kind&&kind!=="asphalt"&&kind!=="timber"&&kind!=="paint")tint.multiplyScalar(.86);
  for(let i=0;i<vertices.length;i++){
   const [x,height,z]=vertices[i],y=height+lift;
   b.pos.push(x,y,z);b.uv.push(uv?uv[i][0]:x/unit,uv?uv[i][1]:z/unit);b.col.push(tint.r,tint.g,tint.b);
  }
  for(const i of indices)b.idx.push(off+i);
 }
 // The grain follows the long side of each board in the building's frame.
 // Recessed backing shows in the narrow gaps, so only the top face is needed.
 function floorboard(at,left,right,start,end,y,color,row){
  const corners=[[left,start],[left,end],[right,end],[right,start]];
  const uv=corners.map(([u,v])=>[u/2+row*.379,v/.4+row*.553]);
  const vertices=corners.map(([u,v])=>{const p=at(u,v);return [p.x,y,p.z];});
  face(vertices,[0,1,2,0,2,3],color,"timber",uv);
 }
 function polygon(points,y,color,kind){
  if(points.length<3)return;
  const loop=points.filter((p,i)=>!i||p.x!==points[i-1].x||p.z!==points[i-1].z);
  if(loop.length>2&&loop[0].x===loop.at(-1).x&&loop[0].z===loop.at(-1).z)loop.pop();
  const vec=loop.map(p=>new T.Vector2(p.x,-p.z));
  face(loop.map(p=>[p.x,y,p.z]),T.ShapeUtils.triangulateShape(vec,[]).flat(),color,kind);
 }
 function strip(points,width,y,color,kind){
  if(points.length<2)return;
  const sides=points.map((p,i)=>{
   const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
   const ax=p.x-a.x,az=p.z-a.z,bx=b.x-p.x,bz=b.z-p.z,la=Math.hypot(ax,az)||1,lb=Math.hypot(bx,bz)||1;
   const nx=az/la+bz/lb,nz=-ax/la-bx/lb,l=Math.hypot(nx,nz)||1;
   const mx=nx/l,mz=nz/l,dot=i===points.length-1?1:Math.abs(mx*bz/lb-mz*bx/lb);
   const r=width*.5/Math.max(.62,dot);
   return [[p.x+mx*r,y,p.z+mz*r],[p.x-mx*r,y,p.z-mz*r]];
  });
  for(let i=1;i<sides.length;i++)face([...sides[i-1],...sides[i]], [0,1,2,1,3,2],color,kind);
 }
 function sign(text,x,y,z,w,h,yaw,background="#31504c",ink="#fff4d8"){
  const key=[text,background,ink,(w/h).toFixed(2)].join("/");
  let mat=labels.get(key);
  if(!mat){
   const c=signCanvas(text,w,h,{background,ink});
   const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
   mat=new T.MeshStandardMaterial({map,roughness:.8,side:T.FrontSide});labels.set(key,mat);
  }
  add(plane,mat,0xffffff,x,y,z,w,h,1,yaw);
 }
 function surfaceMesh(b,mesh){
  const before=mesh?.geometry,g=new T.BufferGeometry();
  for(const [name,values,size] of [["position",b.pos,3],["uv",b.uv,2],["color",b.col,3]]){
   const previous=before?.getAttribute(name).array;
   if(!previous){g.setAttribute(name,new T.Float32BufferAttribute(values,size));continue;}
   const joined=new Float32Array(previous.length+values.length);
   joined.set(previous);joined.set(values,previous.length);g.setAttribute(name,new T.BufferAttribute(joined,size));
  }
  if(before){
   const vertex=before.getAttribute("position").count,oldIndices=before.index.array;
   const Index=g.getAttribute("position").count>65535?Uint32Array:Uint16Array;
   const joined=new Index(oldIndices.length+b.idx.length);joined.set(oldIndices);
   for(let i=0;i<b.idx.length;i++)joined[oldIndices.length+i]=b.idx[i]+vertex;
   g.setIndex(new T.BufferAttribute(joined,1));
  }else g.setIndex(b.idx);
  g.computeVertexNormals();g.computeBoundingSphere();
  if(mesh){mesh.geometry=g;before.dispose();return mesh;}
  mesh=new T.Mesh(g,b.mat);mesh.matrixAutoUpdate=false;mesh.receiveShadow=true;mesh.castShadow=b.shadow;
  mesh.userData.viewRange=Infinity;root.add(mesh);return mesh;
 }
 function instanceMesh({geo,mat,matrices,colors,bindings},mesh){
  if(mesh&&geo.userData.districtRoof)allRoofs(mesh);
  const fresh=!mesh,offset=mesh?.count??0,count=offset+colors.length/3;
  if(!mesh){
   mesh=new T.InstancedMesh(geo,mat,count);
   mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(count*3),3);
   mesh.matrixAutoUpdate=false;mesh.castShadow=geo!==plane&&!mat.transparent;mesh.receiveShadow=true;
   mesh.userData.viewRange=geo===box||geo===rounded||geo===post||geo===plane?245:530;
  }else if(count>mesh.instanceMatrix.count){
   // Three.js buffer attributes cannot grow after upload. Release only this object's
   // instance buffers and retain its shared geometry, materials and scene position.
   const capacity=Math.max(count,mesh.instanceMatrix.count*2);
   const transforms=new Float32Array(capacity*16),tints=new Float32Array(capacity*3);
   transforms.set(mesh.instanceMatrix.array.subarray(0,offset*16));tints.set(mesh.instanceColor.array.subarray(0,offset*3));
   mesh.dispose();
   mesh.instanceMatrix=new T.InstancedBufferAttribute(transforms,16);
   mesh.instanceColor=new T.InstancedBufferAttribute(tints,3);
  }else{
   mesh.instanceMatrix.addUpdateRange(offset*16,matrices.length);mesh.instanceMatrix.needsUpdate=true;
   mesh.instanceColor.addUpdateRange(offset*3,colors.length);mesh.instanceColor.needsUpdate=true;
  }
  mesh.instanceMatrix.array.set(matrices,offset*16);mesh.instanceColor.array.set(colors,offset*3);mesh.count=count;
  // Culling uses the original geometry even if the current camera selected its distant level.
  const shown=mesh.geometry;mesh.geometry=geo;mesh.boundingBox=null;mesh.computeBoundingSphere();mesh.geometry=shown;
  if(bindings)for(const [index,bind] of bindings)bind(mesh,offset+index);
  if(fresh)root.add(mesh);
  return mesh;
 }
 function* finishSteps(){
  // District coordinates are baked into the surfaces and instance matrices.
  // Moving the camera or a shop worker does not move this district.
  root.updateMatrix();root.matrixAutoUpdate=false;
  for(const [key,c] of cells){
   let output=published?.get(key);
   if(published&&!output){output={surfaces:new Map(),batches:new Map()};published.set(key,output);}
   for(const [id,b] of c.surfaces){
    const mesh=surfaceMesh(b,output?.surfaces.get(id));output?.surfaces.set(id,mesh);yield mesh;
   }
   for(const [id,b] of c.batches){
    const mesh=instanceMesh(b,output?.batches.get(id));output?.batches.set(id,mesh);yield mesh;
   }
   cells.delete(key);
  }
 }
 function finish(){
  const steps=finishSteps();
  while(!steps.next().done){} // Small models are ready for use as soon as finish returns.
 }
 return {bindInstances,piece,column,crown,geo,beam,face,floorboard,polygon,strip,sign,treePart,staticModel,lifted,finish,finishSteps};
}
