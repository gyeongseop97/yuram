// Still water mirrors what stands around it: the pavilion over its pond, the bridge over its river.
// One low view of the scene, taken from below the surface a few times a second, serves every pond
// and lake lying at the same level. Like the car mirrors, it never re-runs the shadow pass, never
// moves the main camera and never reads pixels back.
import {stillWater,waterLight} from "./water-shader.js";

export function makeWaterMirror(T,renderer,{hide=[]}={}){
  const light=waterLight(T);
  const target=new T.WebGLRenderTarget(4,4,{
    type:renderer.extensions?.has("EXT_color_buffer_float")?T.HalfFloatType:T.UnsignedByteType,
    depthBuffer:true,stencilBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false
  });
  target.texture.name="유람 물거울";
  const below=new T.PerspectiveCamera();
  const eye=new T.Vector3(),look=new T.Vector3(),aim=new T.Vector3(),spot=new T.Vector3(),size=new T.Vector2();
  const rotation=new T.Matrix4(),plane=new T.Plane(),up=new T.Vector3(0,1,0),clip=new T.Vector4(),corner=new T.Vector4();
  const clear=new T.Color();
  // Water drawn in the main view during the last few frames, and where each piece lies.
  const seen=new Map(),zones=new WeakMap();
  // Water within this height of the mirrored level shares the image: a river falls a little along its course.
  const near=.6;
  const lastEye=new T.Vector3(),lastDirection=new T.Quaternion();
  let main=null,frame=0,level=null,updated=-Infinity,last=0,imaged=false;
  stillWater.seen=(object,camera)=>{if(camera===main)seen.set(object,frame);};

  // The image is drawn with its own variant of every shader: the screen is tone mapped, the image is kept linear.
  // Building them all the moment a pond came into reach froze the picture for a second or two. So the variants for
  // what the image is about to show are handed to the browser one at a time (it compiles them in the background),
  // and whatever has none ready yet is left out of the image for now: it appears a moment later.
  // The first image of a pond waits a little for all it shows; until then the water keeps to the sky.
  const background=Boolean(renderer.extensions?.has("KHR_parallel_shader_compile")&&renderer.properties&&renderer.compile);
  const readied=new WeakMap(),primed=new WeakSet(),compiling=new Set(),inView=new T.Frustum(),lens=new T.Matrix4();
  const queue=[],queued=new Set(),absent=[],shields=[],masks=[],one=[];
  const single={traverse(visit){visit(one[0]);},traverseVisible(){}};
  let busy=false,since=0,calm=0,asked=false;
  // What decides which variant of a material's shader an object needs.
  function variantOf(object){
    const geometry=object.geometry,attributes=geometry?.attributes;
    return (object.isInstancedMesh?1:0)|(object.instanceColor?2:0)|(object.isSkinnedMesh?4:0)|(object.isBatchedMesh?8:0)|
      (attributes?.tangent?16:0)|(attributes?.uv1?32:0)|(attributes?.uv2?64:0)|(geometry?.morphAttributes?.position?128:0)|
      (object.isPoints?256:0)|(object.isLine?512:0)|((attributes?.color?.itemSize??0)<<10);
  }
  // 0: ready to draw. 1: handed over, still compiling. 2: not handed over yet.
  function stateOf(material,variant){
    if(!material||!material.visible||stillWater.materials.has(material))return 0;
    const known=readied.get(material);
    const program=known&&known.version===material.version?known.variants.get(variant):undefined;
    if(program===undefined)return 2;
    return program===null||primed.has(program)?0:1;
  }
  // Everything the image would show, as the renderer itself would pick it.
  function gather(object){
    if(!object.visible||hide.includes(object))return;
    const material=object.material;
    if(material&&(object.isMesh||object.isLine||object.isPoints||object.isSprite)&&object.layers.test(below.layers)&&
       (object.isSprite||!object.frustumCulled||inView.intersectsObject(object))){
      if(object.userData.cover)shields.push(object);
      const variant=variantOf(object);
      let state=0;
      if(Array.isArray(material)){for(const each of material)state=Math.max(state,stateOf(each,variant));}
      else state=stateOf(material,variant);
      if(state){
        absent.push(object);
        const key=(Array.isArray(material)?material[0]:material).id*8192+variant;
        if(state===2&&!queued.has(key)){queued.add(key);queue.push(object);}
      }
    }
    const children=object.children;
    for(let i=0;i<children.length;i++)gather(children[i]);
  }
  function note(material,variant){
    if(!material)return;
    let known=readied.get(material);
    if(!known||known.version!==material.version)readied.set(material,known={version:material.version,variants:new Map()});
    const kept=renderer.properties.get(material);
    known.variants.set(variant,kept.currentProgram??null);
    // A material drawn from both sides has a program for each side.
    if(kept.programs)for(const program of kept.programs.values())if(!primed.has(program))compiling.add(program);
  }
  // Notes what the image cannot show yet (absent) and hands shaders over. True when nothing is missing. place() comes first.
  function prepare(scene,camera,now){
    queue.length=absent.length=shields.length=0;queued.clear();
    if(!background)return true;
    const start=performance.now();
    inView.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix,below.matrixWorldInverse));
    gather(scene);
    // What is new to the image is as a rule new to the main view too, which builds its own shaders for it on the spot.
    // Let it go first: work handed over now would only stand in its way. A long frame says it is still at it.
    if(queue.length&&!asked)calm=Math.max(calm,now+50);
    asked=queue.length>0;
    if(queue.length&&now>=calm){
      const old=renderer.getRenderTarget();
      // The variant depends on where the picture goes, so the image's own target has to be the one in place.
      renderer.setRenderTarget(target);
      try{
        // One at a time: writing a single shader out can take several milliseconds.
        while(queue.length&&performance.now()-start<3){
          const object=one[0]=queue.pop(),variant=variantOf(object),material=object.material;
          renderer.compile(single,below,scene);
          if(Array.isArray(material))for(const each of material)note(each,variant);
          else note(material,variant);
        }
      }finally{renderer.setRenderTarget(old);one.length=0;}
    }
    // A program's first use reads its inputs back from the driver. That too is done here, a few a frame.
    for(const program of compiling){
      if(!program.isReady())continue;
      if(performance.now()-start>4)break;
      program.getUniforms();program.getAttributes();
      primed.add(program);compiling.delete(program);
    }
    return !absent.length;
  }

  function zoneOf(mesh){
    let zone=zones.get(mesh);
    if(zone!==undefined)return zone;
    const geometry=mesh.geometry;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    const box=geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
    // A sheet laid over sloping ground has no single level unless its maker names one
    // (userData.waterLevel, a height in the sheet's own geometry).
    const flat=box.max.y-box.min.y<.25,named=mesh.userData.waterLevel;
    const height=Number.isFinite(named)?spot.set(0,named,0).applyMatrix4(mesh.matrixWorld).y:flat?(box.max.y+box.min.y)/2:null;
    zone=height==null?null:{level:height,box};
    zones.set(mesh,zone);
    return zone;
  }
  // The nearest water in view; the level already mirrored keeps a small advantage so two ponds don't trade places.
  function choose(reach){
    let best=null,nearest=reach;
    for(const [mesh,stamp] of seen){
      if(frame-stamp>3){if(frame-stamp>900)seen.delete(mesh);continue;}
      const zone=zoneOf(mesh);
      if(!zone||eye.y<zone.level+.12)continue;
      const {min,max}=zone.box;
      const gap=Math.hypot(Math.max(min.x-eye.x,0,eye.x-max.x),Math.max(min.z-eye.z,0,eye.z-max.z))
        -(level!=null&&Math.abs(zone.level-level)<near?12:0);
      if(gap<nearest){nearest=gap;best=zone;}
    }
    return best;
  }
  // The eye's image in the water: the same lens, as far below the surface as the eye stands above it.
  function place(camera){
    rotation.extractRotation(camera.matrixWorld);
    look.set(0,0,-1).applyMatrix4(rotation).add(eye);
    below.position.set(eye.x,2*level-eye.y,eye.z);
    aim.set(look.x,2*level-look.y,look.z);
    below.up.set(0,1,0).applyMatrix4(rotation);below.up.y*=-1;
    below.lookAt(aim);
    below.near=camera.near;below.far=camera.far;below.layers.mask=camera.layers.mask;
    below.updateMatrixWorld();
  }
  // Takes the image. place() and prepare() come first.
  function draw(scene,camera,mode){
    renderer.getDrawingBufferSize(size);
    const width=Math.max(256,Math.min(mode==="street"?512:mode==="high"?960:640,Math.round(size.x*(mode==="high"?.5:.4))));
    const height=Math.max(128,Math.round(width*size.y/Math.max(1,size.x)));
    if(target.width!==width||target.height!==height)target.setSize(width,height);
    below.projectionMatrix.copy(camera.projectionMatrix);
    // Where a point of the world falls in the mirror image.
    light.mirrorMatrix.value.set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1)
      .multiply(below.projectionMatrix).multiply(below.matrixWorldInverse);
    // Slant the near plane onto the water (Lengyel), so nothing under the surface enters the image.
    plane.setFromNormalAndCoplanarPoint(up,spot.set(0,level+(mode==="street"?.21:-.04),0)).applyMatrix4(below.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    const m=below.projectionMatrix.elements;
    corner.set((Math.sign(clip.x)+m[8])/m[0],(Math.sign(clip.y)+m[9])/m[5],-1,(1+m[10])/m[14]);
    clip.multiplyScalar(2/clip.dot(corner));
    m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1;m[14]=clip.w;
    below.projectionMatrixInverse.copy(below.projectionMatrix).invert();

    const old=renderer.getRenderTarget(),shadow=renderer.shadowMap.needsUpdate,background=scene.background;
    const alpha=renderer.getClearAlpha(),shown=hide.map(object=>object.visible);
    renderer.getClearColor(clear);
    try{
      // The sky is worked out exactly in the water's own shader: an empty pixel here means "sky".
      for(const object of hide)object.visible=false;
      for(const material of stillWater.materials)material.visible=false;
      // What has no shader ready stays out of this image, and so do the depth covers: one would leave its outline behind.
      if(absent.length){
        for(const object of absent){masks.push(object.layers.mask);object.layers.mask=0;}
        for(const shield of shields)shield.visible=false;
      }
      renderer.shadowMap.needsUpdate=false;
      scene.background=null;
      renderer.setClearColor(0x000000,0);
      light.mirrorMap.value=null; // asphalt is visible in the reflected frustum too
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene,below);
    }finally{
      renderer.setRenderTarget(old);renderer.setClearColor(clear,alpha);
      renderer.shadowMap.needsUpdate=shadow;scene.background=background;
      for(const material of stillWater.materials)material.visible=true;
      for(const [i,object] of hide.entries())object.visible=shown[i];
      if(masks.length){
        // Last first: a cover shares its layers with the piece it belongs to.
        for(let i=masks.length-1;i>=0;i--)absent[i].layers.mask=masks[i];
        masks.length=0;
        for(const shield of shields)shield.visible=true;
      }
    }
    light.mirrorMap.value=target.texture;
  }
  // Call once a frame, before the main view is drawn. mode is the effects level; slow stretches the pause between images.
  function refresh(scene,camera,now,mode,slow=false,roadLevel=null){
    frame++;main=camera;
    const state=light.mirrorPlane.value,step=Math.min(1,Math.max(0,now-last)/320);
    if(now-last>60)calm=now+300;
    last=now;
    camera.updateWorldMatrix(true,false);
    eye.setFromMatrixPosition(camera.matrixWorld);
    // One plane per frame. A wet street shares the water pass, never a third scene traversal.
    const water=mode==="low"?null:choose(mode==="high"?260:150);
    const street=!water&&mode==="high"&&Number.isFinite(roadLevel)&&eye.y>roadLevel+.22&&eye.y<roadLevel+12;
    const zone=street?{level:Math.round(roadLevel*4)/4}:water;
    if(!zone){
      // Let the last image fade out; it still matches the level it was taken for.
      state.y=Math.max(0,state.y-step);
      if(!state.y)level=null;
      return false;
    }
    if(level==null||Math.abs(zone.level-level)>near*2){level=zone.level;updated=-Infinity;state.y=0;imaged=false;since=0;}
    else if(zone.level!==level&&!street){level=zone.level;updated=-Infinity;}
    // Reproject the previous image between captures. Parked cameras only
    // need a refresh for passing traffic. Never run a second shadow pass.
    const moving=street&&(eye.distanceToSquared(lastEye)>.035||1-Math.abs(camera.quaternion.dot(lastDirection))>.00005);
    const interval=street?(moving?(slow?145:72):(slow?280:190)):(mode==="high"?48:96)*(slow?1.7:1);
    const due=now-updated>=interval;
    let drawn=false;
    // While something is missing the shaders are seen to every frame, not only when an image is due.
    if(due||busy){
      if(street&&due)level=zone.level;
      place(camera);
      // The high quality street already renders into a linear HDR target.
      // Reuse its programs. With continual traffic the warm-up queue can
      // otherwise starve the facades behind newly arriving drivers.
      const complete=street?true:prepare(scene,camera,now);
      if(street)absent.length=shields.length=0;
      busy=!complete;
      if(due){
        // The first image of a pond waits a moment for all it shows. Later ones are taken as they come.
        if(!complete&&!imaged&&!since)since=now;
        if(complete||imaged||now-since>1500){
          draw(scene,camera,street?"street":mode);
          lastEye.copy(eye);lastDirection.copy(camera.quaternion);
          updated=now;drawn=imaged=true;since=0;
        }
      }
    }
    // Without an image of this level yet, the water keeps to the sky.
    state.x=level;state.y=imaged?Math.min(1,state.y+step):0;
    return drawn;
  }
  function dispose(){
    stillWater.seen=null;seen.clear();compiling.clear();
    light.mirrorPlane.value.y=0;light.mirrorMap.value=null;
    target.dispose();
  }
  return {refresh,dispose,get level(){return level;},get size(){return [target.width,target.height];}};
}
