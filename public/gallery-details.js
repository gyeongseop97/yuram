import {profile} from "./model-profiles.js";

// Exhibition carpentry with rolled outer beads and a recessed brass reveal.
export function mountForm(T,key="base"){
  const rows=key==="page"?[[-.50,.477,.489],[-.12,.498,.497],[.32,.493,.495],[.49,.46,.475]]:
    key==="top"?[[-.5,.456,.443],[-.42,.48,.474],[-.24,.497,.495],[.21,.50,.50],[.41,.496,.489],[.5,.463,.449]]:
    [[-.5,.457,.44],[-.381,.459,.444],[-.33,.5,.5],[-.264,.498,.498],[-.189,.473,.47],[.299,.466,.463],
      [.328,.494,.496],[.43,.5,.5],[.5,.487,.478]];
  return profile(T,rows,{key:"mount-"+key,power:.18,sides:24,
    shape:key==="page"?(x,z,y)=>[x,z,y+1.09*Math.cos(x*3.74)]:undefined});
}

// One mesh per complete frame. All the mitres use the actual picture size,
// so the inside lip stays outside the image even on portrait-format works.
export function framed(T,mesh,w,h,depth,width){
  const positions=[],indices=[],colors=[],tint=new T.Color();
  const rows=[[1,-.50,.61],[1,.015,.72],[.92,.31,.88],[.84,.405,1.05],[.77,.30,.90],
    [.69,.24,.68],[.6,.27,.70],[.34,.401,.87],[.305,.47,1.04],[.22,.475,1.1],[.13,.36,.90],[.046,.22,.71],[.046,-.44,.61]];
  for(const [j,[s,z,value]] of rows.entries()){
    for(let i=0;i<4;i++){
      const x=(i===0||i===3?-1:1),y=(i<2?-1:1),a=j*4+i,b=j*4+(i+1)%4;
      positions.push(x*(w/2+s*width),y*(h/2+s*width),z*depth);
      tint.copy(mesh.material.color).multiplyScalar(value);
      colors.push(tint.r,tint.g,tint.b);
      if(j)indices.push(a-4,b-4,a,b-4,b,a);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  mesh.geometry=geometry;mesh.scale.set(1,1,1);
  const material=mesh.material.clone();material.vertexColors=true;material.color.setHex(0xffffff);mesh.material=material;
}

export function trackLights(T,parent,fixtures){
  if(!fixtures.length)return;
  // No extra shadow maps or light sources. All the trim and luminous faces
  // share one geometry and a single instanced draw across the gallery.
  const g=profile(T,[[-.15,.098],[-.153,.111],[-.18,.113],[-.18,.134],[-.164,.14],[-.135,.14],[-.122,.131],
    [.106,.131],[.132,.117],[.153,.084],[.157,.027],[.307,.027],[.31,.056],[.352,.056]],{
    sides:16,key:"ceiling-cans",paint:j=>j<=1?0xffefbf:j===4||j===8?0x987a56:j===6||j===10?0x171e21:0x3f4445
  });
  const mesh=new T.InstancedMesh(g,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),fixtures.length);
  const place=new T.Object3D();
  fixtures.forEach(([x,y,z,rx,rz],i)=>{
    const drop=.35;
    place.rotation.set(rx,0,rz);
    place.position.set(0,-drop,0).applyQuaternion(place.quaternion);
    place.position.x+=x;place.position.y+=y;place.position.z+=z;
    place.updateMatrix();mesh.setMatrixAt(i,place.matrix);
  });
  mesh.computeBoundingSphere();parent.add(mesh);
}
