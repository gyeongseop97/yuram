import * as T from "three";

const distantTube=new T.CylinderGeometry(1,1,1,6);
const distantSphere=new T.SphereGeometry(1,8,5);

// Register local, static batches once. Use the nearest point of each batch
// and the actual viewport height: a zoom lens or a high-DPI screen retains
// the original detail farther away. Hysteresis avoids flicker on the boundary.
export function coastDetail(root){
 const levels=[],eye=new T.Vector3(),previous=new T.Vector3(Infinity,Infinity,Infinity);
 let previousFocal=0;
 function shape(mesh,far,detailSize){
  const near=mesh.geometry;
  mesh.computeBoundingBox();mesh.computeBoundingSphere();
  levels.push({bounds:mesh.boundingBox,detailSize,distant:false,
   apply:distant=>{mesh.geometry=distant?far:near;}});
 }
 function trim(geometry,count,detailSize){
  geometry.computeBoundingBox();
  levels.push({bounds:geometry.boundingBox,detailSize,distant:false,
   apply:distant=>geometry.setDrawRange(0,distant?count:Infinity)});
 }
 function update(camera,height=1080){
  if(!camera)return;
  const focal=camera.projectionMatrix.elements[5]*height*.5;
  root.worldToLocal(eye.copy(camera.position));
  if(previousFocal===focal&&eye.distanceToSquared(previous)<1)return;
  previous.copy(eye);previousFocal=focal;
  for(const level of levels){
   const distance=level.bounds.distanceToPoint(eye);
   const far=distance>Math.max(105,level.detailSize*focal)*(level.distant ? .91 : 1.09);
   if(far!==level.distant){level.distant=far;level.apply(far);}
  }
 }
 return {shape,trim,update};
}

// Keep every instance and its original material. Only the cross section of
// distant posts, roof tiles, rail caps and similar round parts changes.
export function roundPropDetail(root,tube,sphere,stretch=1){
 const banks=[];
 const matrix=new T.Matrix4(),scale=new T.Vector3();
 for(const mesh of root.children){
  const full=mesh.geometry;
  if(!mesh.isInstancedMesh||(full!==tube&&full!==sphere))continue;
  let radius=0;
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,matrix);scale.setFromMatrixScale(matrix);
   radius=Math.max(radius,scale.x,scale.z,full===sphere?scale.y:0);
  }
  mesh.computeBoundingBox();
  banks.push({mesh,full,far:full===tube?distantTube:distantSphere,radius:radius*stretch,bounds:mesh.boundingBox});
 }
 const eye=new T.Vector3(),previous=new T.Vector3(Infinity,Infinity,Infinity);
 let lastZoom=0;
 return camera=>{
  if(!camera)return;
  const zoom=camera.projectionMatrix.elements[5];
  root.worldToLocal(eye.copy(camera.position));
  if(lastZoom===zoom&&eye.distanceToSquared(previous)<1)return;
  previous.copy(eye);lastZoom=zoom;
  for(const {mesh,full,far,radius,bounds} of banks){
   // Nearest edge of the entire batch, so reaching any end of a pier or ship
   // restores its high-detail parts. Separate thresholds avoid edge flicker.
   const distant=mesh.geometry===far;
   const threshold=Math.max(distant ? 64 : 78,radius*zoom/(distant ? .009 : .0075));
   mesh.geometry=bounds.distanceToPoint(eye)>threshold?far:full;
  }
 };
}
