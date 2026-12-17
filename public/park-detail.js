// Keep one copy of the attributes in GPU memory. For distant round details,
// collapse adjacent rings on the ORIGINAL mesh and draw a smaller index list.
// This also preserves the seams and hand-sculpted outline of the slide rafts.
const distant=new WeakMap();
function reducedMesh(T,source,indices){
  const size=indices.count??indices.length;
  if(!size||size>=source.index.count)return source;
  const g=new T.BufferGeometry();
  for(const [name,attr] of Object.entries(source.attributes))g.setAttribute(name,attr);
  g.setIndex(indices);g.boundingSphere=source.boundingSphere;
  return g;
}
function ringIndices(T,g){
  const p=g.parameters;
  if(!p||!g.index)return g;
  // Three's regular grids include both ends of a closed seam. Retain these
  // endpoints, and use matching divisions on the side and caps of a cylinder.
  let width,height,w,h;
  switch(g.type){
    case "SphereGeometry":
      width=p.widthSegments;height=p.heightSegments;w=Math.max(7,Math.ceil(width/2));h=Math.max(5,Math.ceil(height/2));break;
    case "TorusGeometry":
      width=p.tubularSegments;height=p.radialSegments;w=Math.max(14,Math.ceil(width*.6));h=4;break;
    case "TubeGeometry":
      width=p.radialSegments;height=p.tubularSegments;w=4;h=Math.max(8,Math.ceil(height*.6));break;
    case "LatheGeometry":
      width=w=p.points.length-1;height=p.segments;h=Math.max(10,Math.ceil(height/2));break;
    case "CylinderGeometry":
      width=p.radialSegments;height=h=p.heightSegments;w=Math.max(6,Math.ceil(width/2));break;
    default:return g;
  }
  if(width<=w&&height<=h)return g;
  const count=g.attributes.position.count,remap=new Uint32Array(count);
  const collapse=(i,n,steps)=>n<=steps?i:Math.round(Math.round(i*steps/n)*n/steps);
  let at=0;
  for(let y=0;y<=height;y++){
    const row=(width+1)*collapse(y,height,h);
    for(let x=0;x<=width;x++)remap[at++]=row+collapse(x,width,w);
  }
  if(g.type==="CylinderGeometry")while(at<count){
    for(let x=0;x<width;x++){remap[at]=at;at++;}
    const edge=at;
    for(let x=0;x<=width;x++)remap[at++]=edge+collapse(x,width,w);
  }
  if(at!==count)return g;
  const indices=[],source=g.index.array;
  for(let i=0;i<source.length;i+=3){
    const a=remap[source[i]],b=remap[source[i+1]],c=remap[source[i+2]];
    if(a!==b&&b!==c&&a!==c)indices.push(a,b,c);
  }
  return reducedMesh(T,g,indices);
}
function lower(T,g){
  if(distant.has(g))return distant.get(g);
  const far=g.userData.bevel?new T.BoxGeometry():
    g.type==="IcosahedronGeometry"&&g.parameters.detail===1?new T.IcosahedronGeometry(g.parameters.radius,0):ringIndices(T,g);
  distant.set(g,far);return far;
}

// Bake the solid parts of each rigid frame once, in local coordinates. Leave
// seat anchors, camera mounts, transparent effects and dynamic shaders alone.
export function bakeRideParts(T,base,parts,material,shadow,receive=shadow){
  if(!parts.length)return;
  const v=new T.Vector3(),matrix=new T.Matrix4(),normalMatrix=new T.Matrix3();
  const inverse=base.matrixWorld.clone().invert();
  let count=0,size=0,farSize=0;
  const sources=parts.map(part=>{
    const g=part.geometry,low=lower(T,g);
    const indices=low.attributes.position===g.attributes.position?low.index:g.index;
    count+=g.attributes.position.count;size+=g.index?.count??g.attributes.position.count;
    farSize+=indices?.count??g.attributes.position.count;return indices;
  });
  const positions=new Float32Array(count*3),normals=new Float32Array(count*3),colors=new Float32Array(count*3);
  const Type=count>=65535?Uint32Array:Uint16Array;
  const indices=new Type(size),low=farSize<size?new Type(farSize):null;
  let offset=0,cursor=0,farCursor=0;
  for(let j=0;j<parts.length;j++){
    const part=parts[j],g=part.geometry,{position,normal}=g.attributes,index=g.index;
    matrix.multiplyMatrices(inverse,part.matrixWorld);normalMatrix.getNormalMatrix(matrix);
    for(let i=0;i<position.count;i++){
      const at=(offset+i)*3;
      v.fromBufferAttribute(position,i).applyMatrix4(matrix).toArray(positions,at);
      v.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix).toArray(normals,at);
      part.material.color.toArray(colors,at);
    }
    const n=index?.count??position.count;
    for(let i=0;i<n;i++)indices[cursor++]=offset+(index?index.getX(i):i);
    if(low){
      const source=sources[j],length=source?.count??position.count;
      for(let i=0;i<length;i++)low[farCursor++]=offset+(source?source.getX(i):i);
    }
    offset+=position.count;
  }
  const near=new T.BufferGeometry();
  near.setAttribute("position",new T.BufferAttribute(positions,3));
  near.setAttribute("normal",new T.BufferAttribute(normals,3));
  near.setAttribute("color",new T.BufferAttribute(colors,3));
  near.setIndex(new T.BufferAttribute(indices,1));near.computeBoundingSphere();
  distant.set(near,low?reducedMesh(T,near,new T.BufferAttribute(low,1)):near);
  const mesh=new T.Mesh(near,material);mesh.castShadow=shadow;mesh.receiveShadow=receive;
  mesh.matrixAutoUpdate=false;
  for(const part of parts)part.removeFromParent();
  base.add(mesh);
}

// Use each ride's complete envelope (including the track), so climbing the lift
// or riding the wheel never switches a passenger's own vehicle to lower detail.
export function parkDetail(T,roots){
  const groups=[],last=new T.Vector3(Infinity,0,0),sphere=new T.Sphere();
  for(const root of roots){
    const pieces=[],bounds=new T.Sphere();
    root.updateWorldMatrix(true,true);
    root.traverse(m=>{
      if(!m.isMesh||!m.frustumCulled||!m.geometry.attributes.position)return;
      const near=m.geometry;
      if(m.isInstancedMesh&&!m.boundingSphere)m.computeBoundingSphere();
      if(!m.isInstancedMesh&&!near.boundingSphere)near.computeBoundingSphere();
      sphere.copy(m.isInstancedMesh?m.boundingSphere:near.boundingSphere).applyMatrix4(m.matrixWorld);
      bounds.union(sphere);
      if(m.material.transparent||m.material.map||m.material.isShaderMaterial||m.material.vertexColors&&!distant.has(near))return;
      const far=lower(T,near);
      if(far!==near)pieces.push({mesh:m,near,far});
    });
    if(pieces.length)groups.push({bounds,pieces,reduced:false});
  }
  let focal=0;
  return camera=>{
    if(!camera?.position)return;
    const zoom=Math.max(1,(camera.projectionMatrix?.elements[5]??1.84)/1.84);
    if(last.distanceToSquared(camera.position)<9&&Math.abs(zoom-focal)<.02)return;
    last.copy(camera.position);focal=zoom;
    for(const group of groups){
      const {bounds,pieces}=group;
      const range=bounds.radius+(group.reduced?63:72)*zoom;
      const reduced=last.distanceToSquared(bounds.center)>range*range;
      if(group.reduced===reduced)continue;
      group.reduced=reduced;
      for(const {mesh,near,far} of pieces)mesh.geometry=reduced?far:near;
    }
  };
}
