// A footprint-sized ambient contact, independent of the directional shadow.
// All on-foot visitors share one quad and one draw, even on cloudy nights.
export function walkerContacts(T,scene){
  let mesh,count=0,capacity=64;
  const face=new T.PlaneGeometry(.70,.56).rotateX(-Math.PI/2);
  const mask=new Uint8Array(48*48*4);
  for(let y=0,i=0;y<48;y++)for(let x=0;x<48;x++,i+=4){
    const u=(x-23.5)/24,v=(y-23.5)/24;
    const ao=Math.max(0,1-u*u-v*v);
    const sole=Math.max(0,1-((Math.abs(u)-.22)**2*19+v*v*3.5));
    mask[i]=mask[i+1]=mask[i+2]=255;
    mask[i+3]=Math.round(255*(.62*ao*ao+.38*sole*sole));
  }
  const map=new T.DataTexture(mask,48,48);
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=map.needsUpdate=true;
  const material=new T.MeshBasicMaterial({color:0x10223b,map,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,transparent:true,toneMapped:false});
  const m=new T.Matrix4();
  function grow(){
    const old=mesh;
    if(old)capacity*=2;
    mesh=new T.InstancedMesh(face,material,capacity);
    mesh.name="Walker contact";mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if(old){
      mesh.instanceMatrix.array.set(old.instanceMatrix.array);
      old.removeFromParent();old.dispose();
    }
    mesh.matrixAutoUpdate=false;mesh.renderOrder=-1;
    scene.add(mesh);
  }
  return {
    add(model,rangeSq){
      if(!model.footContact||model.ridePose||model.inCabin||rangeSq>=27*27)return;
      const {group,shadow}=model;
      if(shadow.visible)return;
      const fade=Math.min(1,(729-rangeSq)/440)*model.footContact;
      if(fade<=.01)return;
      if(!mesh||count===capacity)grow();
      const p=group.position;
      m.makeRotationY(group.rotation.y);
      const e=m.elements;
      // Shrink the footprint as the sole lifts or becomes subpixel.
      e[0]*=fade;e[2]*=fade;e[8]*=fade;e[10]*=fade;
      m.setPosition(p.x,p.y+shadow.position.y-.004,p.z);
      mesh.setMatrixAt(count++,m);
    },
    flush(sun){
      if(!mesh)return;
      mesh.visible=count!==0;mesh.count=count;
      material.opacity=sun?.42:.54;
      if(count){
        mesh.instanceMatrix.clearUpdateRanges();
        mesh.instanceMatrix.addUpdateRange(0,count*16);
        mesh.instanceMatrix.needsUpdate=true;
      }
      count=0;
    }
  };
}
