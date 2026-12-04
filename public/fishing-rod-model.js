const tau=2*Math.PI, steps=12, sides=7, shaftLength=2.65;
const rodAssets=new WeakMap();

function flexibleBlank(T){
  const rings=steps+1;
  const positions=new T.BufferAttribute(new Float32Array(rings*sides*3),3).setUsage(T.DynamicDrawUsage);
  const normals=new T.BufferAttribute(new Float32Array(rings*sides*3),3).setUsage(T.DynamicDrawUsage);
  const colors=[],idx=[],tint=new T.Color();
  for(let j=0;j<rings;j++)for(let i=0;i<sides;i++){
    tint.setHex(j===steps?0xff7352:j>=steps-2?0xffe5a7:j===2||j===6?0x93bbb7:0x1f505a);
    colors.push(tint.r,tint.g,tint.b);
    if(j===steps)continue;
    const a=j*sides+i,b=j*sides+(i+1)%sides;
    idx.push(a,a+sides,b,b,a+sides,b+sides);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",positions);geometry.setAttribute("normal",normals);
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));geometry.setIndex(idx);
  const cos=Array.from({length:sides},(_,i)=>Math.cos(tau*i/sides));
  const sin=Array.from({length:sides},(_,i)=>Math.sin(tau*i/sides));
  let previous=-Infinity,tip=new T.Vector3();
  function bend(amount){
    if(Math.abs(amount-previous)<.002)return tip;
    previous=amount;
    for(let j=0;j<rings;j++){
      const t=j/steps,t2=t*t;
      const y=shaftLength*t*(1-.23*amount*t2),z=shaftLength*.49*amount*t2*t;
      const slope=1.47*amount*t2/(1-.69*amount*t2);
      const normalLength=Math.hypot(1,slope),radius=.012+.029*(1-t);
      for(let i=0;i<sides;i++){
        const ny=-slope*sin[i]/normalLength,nz=sin[i]/normalLength,index=j*sides+i;
        positions.setXYZ(index,radius*cos[i],y+ny*radius,z+nz*radius);
        normals.setXYZ(index,cos[i],ny,nz);
      }
      if(j===steps)tip.set(0,y,z);
    }
    positions.needsUpdate=normals.needsUpdate=true;return tip;
  }
  return {geometry,bend};
}

function shared(T){
  let assets=rodAssets.get(T);
  if(!assets){
    const finished=color=>new T.MeshStandardMaterial({color,roughness:.67});
    const rest=flexibleBlank(T);rest.bend(.055);rest.geometry.computeBoundingSphere();
    assets={cylinder:new T.CylinderGeometry(1,1,1,12),sphere:new T.SphereGeometry(1,12,8),
      cork:finished(0xc49562),metal:finished(0xb8d0ce),spool:finished(0x274b54),
      shaft:new T.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.10}),rest};
    rodAssets.set(T,assets);
  }
  return assets;
}

export function makeFishingRod(T,flexible=false){
  const a=shared(T),rod=new T.Group();
  rod.name="낚싯대";rod.scale.x=-1;
  function mesh(parent,geometry,material,x,y,z,w,h,d){
    const part=new T.Mesh(geometry,material);
    part.position.set(x,y,z);part.scale.set(w,h,d);parent.add(part);return part;
  }
  const shaft=flexible?flexibleBlank(T):a.rest;
  const blank=mesh(rod,shaft.geometry,a.shaft,0,0,0,1,1,1);
  blank.frustumCulled=!flexible;
  mesh(rod,a.cylinder,a.cork,0,-.09,0,.045,.39,.045);
  mesh(rod,a.cylinder,a.metal,0,-.268,0,.048,.031,.048);
  mesh(rod,a.cylinder,a.spool,0,.123,0,.046,.06,.046);
  const hub=mesh(rod,a.cylinder,a.spool,-.07,-.011,.018,.064,.12,.064);
  hub.rotation.z=Math.PI/2;
  const spool=mesh(rod,a.cylinder,a.metal,-.134,-.011,.018,.066,.014,.066);
  spool.rotation.z=Math.PI/2;
  const crank=new T.Group();crank.position.set(-.15,-.011,.018);rod.add(crank);
  mesh(crank,a.cylinder,a.metal,0,-.028,0,.012,.063,.012);
  const knob=mesh(crank,a.sphere,a.cork,-.021,-.058,0,.040,.030,.031);
  return {rod,shaft,crank,knob};
}
