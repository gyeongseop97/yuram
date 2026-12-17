// Put the lens in front of the animated neck, along the *view* bearing.
// A wider or downward view needs extra room to clear a thick collar.
export function eyeLead(pitch,fov){
  const edge=Math.min(1,Math.max(0,(pitch+fov*.5-85)/38));
  return .165+.115*edge*edge*(3-2*edge);
}

// A hidden Object3D also disappears from the sun's depth map. On refresh
// frames keep the actual hair, hat and neck as casters, without writing
// colour or camera depth. Never replace a shared material in place.
export function makeEyeMask(T){
  const shadowOnly=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false});
  const masked=[],materials=[];
  function mask(object){
    if(!object.isMesh)return;
    masked.push(object);materials.push(object.material);
    object.material=shadowOnly;
  }
  return function draw(renderer,scene,camera,model,refreshShadow){
    const {headJoint,skinParts}=model;
    if(refreshShadow){
      headJoint.traverseVisible(mask);
      for(const skin of skinParts)mask(skin);
    }else{
      headJoint.visible=false;
      for(const skin of skinParts)skin.visible=false;
    }
    try{renderer.render(scene,camera);}
    finally{
      headJoint.visible=true;
      for(const skin of skinParts)skin.visible=true;
      while(masked.length)masked.pop().material=materials.pop();
    }
  };
}
