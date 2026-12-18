import {springBoneClasses} from "./three-vrm-springbone.js";

// Bind once per shared cut. Bone zero keeps the scalp and fringe attached.
// A lock blends adjacent hinges along its length. Loose hair also blends
// across the left, centre and right chains, using four weights at most.
function weightCut(T,geometry,chains){
  if(geometry.attributes.skinIndex)return;
  const pos=geometry.attributes.position,n=pos.count;
  const indices=new Uint16Array(n*4),weights=new Float32Array(n*4);
  function weight(i,chain,pair,amount){
    const points=chains[chain].points,count=points.length-1,root=points[0][1];
    const t=Math.max(0,(root-pos.getY(i))/(root-points[count][1])*count);
    const u=Math.min(count,t<.5?t*2:t+.5),lower=Math.floor(u),mix=u-lower;
    const k=4*i+pair*2;
    indices[k]=lower?chain*count+lower:0;
    indices[k+1]=chain*count+Math.min(count,lower+1);
    weights[k]=(1-mix)*amount;weights[k+1]=mix*amount;
  }
  if(chains[0].first!=null){
    for(let i=0;i<chains[0].first;i++)weights[4*i]=1;
    chains.forEach(({first,end},j)=>{
      for(let i=first;i<end;i++)weight(i,j,0,1);
    });
  }else{
    for(let i=0;i<n;i++){
      const side=pos.getX(i)/.316,mix=Math.min(1,Math.abs(side));
      weight(i,1,0,1-mix);weight(i,side<0?0:2,1,mix);
    }
  }
  geometry.setAttribute("skinIndex",new T.Uint16BufferAttribute(indices,4));
  geometry.setAttribute("skinWeight",new T.Float32BufferAttribute(weights,4));
}

export function makeSecondaryMotion(T){
  const {VRMSpringBoneJoint,VRMSpringBoneLimitCone,VRMSpringBoneCollider,VRMSpringBoneColliderShapeSphere}=springBoneClasses(T);
  const identity=new T.Matrix4(),base=new T.Vector3(),scale=new T.Vector3(),position=new T.Vector3(),rotation=new T.Quaternion();
  const collider=(radius,y)=>new VRMSpringBoneCollider(new VRMSpringBoneColliderShapeSphere({
    radius,offset:new T.Vector3(0,y,0)
  }));
  function rig(source,chains,type){
    const root=new T.Bone(),bones=[root],links=[];
    const loose=type==="loose",hair=loose||type==="tail";
    const colliders=hair?[collider(.335,0),collider(.242,-.62)]:[];
    const groups=hair?[{colliders}]:[];
    for(const c of colliders)root.add(c);
    for(const {points} of chains){
      let parent=root;
      for(let i=0;i<points.length;i++){
        const node=new T.Bone();
        node.position.fromArray(points[i]);
        if(i)node.position.sub(position.fromArray(points[i-1]));
        node.updateMatrix();parent.add(node);
        if(i){
          const stiffness=loose?5.4-i*.77:hair?3.81-i*.75:type==="scarf"?3.2:2.38;
          const drag=loose ? .42:hair ? .34-i*.032:.32;
          const spring=new VRMSpringBoneJoint(parent,node,{hitRadius:.027},groups);
          spring.limit=new VRMSpringBoneLimitCone({angle:loose ? .19:hair ? .39:type==="scarf" ? .28:.37});
          links.push({spring,stiffness,drag});
        }
        parent=node;
        if(i<points.length-1)bones.push(node);
      }
    }
    root.updateMatrixWorld(true);
    for(const {spring} of links)spring.setInitState();
    return {source,root,bones,links,colliders,type,last:new T.Vector3(),offset:new T.Vector3(),ready:false};
  }

  function bindHair(model,geometry,chains){
    weightCut(T,geometry,chains);
    const state=rig(model.hairMesh,chains,chains[0].first==null?"loose":"tail");
    const mesh=state.mesh=new T.SkinnedMesh(geometry,model.hairMesh.material);
    mesh.name="Spring hair";mesh.castShadow=true;
    mesh.bindMode=T.DetachedBindMode;
    mesh.bind(new T.Skeleton(state.bones),identity);
    if(!geometry.boundingSphere)geometry.computeBoundingSphere();
    mesh.boundingSphere=geometry.boundingSphere.clone();
    mesh.boundingSphere.radius+=.53;
    model.face.add(mesh);
    return state;
  }
  function release(model){
    const state=model.hairSpring;
    if(!state)return;
    state.mesh.removeFromParent();
    state.mesh.skeleton.dispose();
    model.hairMesh.visible=true;model.hairSpring=null;
  }
  function stop(model){
    const hair=model.hairSpring;
    if(hair){
      hair.ready=false;hair.mesh.visible=false;
      model.hairMesh.visible=true;
    }
    const item=model.itemSpring;
    if(item){
      item.ready=false;item.pivot.quaternion.identity();
    }
  }

  // The solver runs in a small frame that follows the character. Rotation
  // and gait come from the posed head/chest. Only part of the game's fast
  // map translation drives the ends, so a sprint cannot stretch the hair.
  function step(state,model,delta,reset,wind){
    const {source,root,links,colliders,last,offset,type}=state;
    source.updateWorldMatrix(true,false);
    source.matrixWorld.decompose(position,rotation,scale);
    base.setFromMatrixPosition(model.group.matrixWorld);
    const inv=1/Math.max(.001,Math.abs(scale.y));
    reset=reset||!state.ready||base.distanceToSquared(last)>Math.max(.8,delta*15)**2;
    if(reset)offset.setScalar(0);
    else offset.addScaledVector(last.sub(base),-inv*(type==="loose" ? .055:.097));
    last.copy(base);
    position.sub(base).multiplyScalar(inv).add(offset);
    if(reset){
      root.position.copy(position);root.quaternion.copy(rotation);
      root.updateMatrixWorld(true);
      for(const {spring} of links)spring.reset();
      state.ready=true;
    }else if(delta>0){
      // Interpolate the anchor on dropped frames. Scale Verlet damping and
      // forcing for fractional ticks on high-refresh displays.
      const steps=Math.min(6,Math.ceil(delta*60)),dt=delta/steps,tick=dt*60;
      for(let remaining=steps;remaining>0;remaining--){
        root.position.lerp(position,1/remaining);root.quaternion.slerp(rotation,1/remaining);
        root.updateMatrixWorld(true);
        for(const c of colliders)c.updateWorldMatrix(false,false);
        for(const {spring,stiffness,drag} of links){
          const {bone,child,settings}=spring;
          bone.matrixWorld.multiplyMatrices(bone.parent.matrixWorld,bone.matrix);
          child.matrixWorld.multiplyMatrices(bone.matrixWorld,child.matrix);
          settings.stiffness=stiffness*tick;
          settings.dragForce=1-(1-drag)**tick;
          settings.gravityPower=.245*tick;
          settings.gravityDir.set(wind*.84,-1,0).normalize().applyQuaternion(rotation);
          spring.update(dt);
        }
      }
    }
    // Supply mesh-local bone transforms. The detached palette stays stable
    // even in cities tens of kilometres from the origin.
    root.matrixWorld.identity();
    for(let i=1;i<state.bones.length;i++){
      const bone=state.bones[i];
      bone.matrixWorld.multiplyMatrices(bone.parent.matrixWorld,bone.matrix);
    }
  }

  function update(model,enabled,delta,reset,wind){
    const geometry=model.hairMesh.geometry;
    if(model.hairSpring&&model.hairSpring.mesh.geometry!==geometry&&!model.distant)release(model);
    if(!enabled||model.distant){stop(model);return;}
    const chains=geometry.userData.hairChains;
    if(chains){
      const state=model.hairSpring??=bindHair(model,geometry,chains);
      const {mesh}=state;
      mesh.material=model.hairMesh.material;
      mesh.scale.copy(model.hairMesh.scale);
      model.hairMesh.visible=false;mesh.visible=true;
      step(state,model,delta,reset,wind);
    }
    const pivot=model.bag.visible?model.pouchJoint:model.overcoat.visible?model.scarfJoint:null;
    if(model.itemSpring&&model.itemSpring.pivot!==pivot){
      model.itemSpring.pivot.quaternion.identity();model.itemSpring=null;
    }
    if(pivot){
      if(!model.itemSpring){
        const {x,y,z}=pivot.position,scarf=pivot===model.scarfJoint;
        const points=[[x,y,z],[x,y-(scarf ? .23:.121),z]];
        model.itemSpring=rig(pivot.parent,[{points}],scarf?"scarf":"bag");
        model.itemSpring.pivot=pivot;
      }
      const item=model.itemSpring;
      step(item,model,delta,reset,wind);
      pivot.quaternion.copy(item.bones[1].quaternion);
      // The coat blocks an inward swing. The free end can lift away.
      pivot.rotation.x=Math.min(.078,pivot.rotation.x);
    }
  }
  return {update,stop,release};
}
