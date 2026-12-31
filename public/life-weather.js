import {boardingStep} from "./park-boarding.js";
import {isCycling} from "./sejong-bike.js";

// The collision root already follows the centre of the walkable surface.
// Sample either side of that root for the animation, ignoring cliff edges.
export function strideSlope(actor,model,height,floor,now){
  if(!actor.stepping||actor.bus||actor.sport||actor.onBack||isCycling(actor)||
    actor.coast&&actor.coast.mode!=="walk")return 0;
  if(now<model.nextSlopeProbe)return model.strideSlope;
  model.nextSlopeProbe=now+73;
  const heading=actor.heading*Math.PI/180,dx=.24*Math.sin(heading),dy=-.24*Math.cos(heading);
  function probe(sign){
    const point={x:actor.x+sign*dx,y:actor.y+sign*dy,up:actor.up,coast:actor.coast};
    if(actor.parkStair){
      point.parkStair=boardingStep(actor,point);
      if(point.parkStair===false)return floor;
    }
    const h=height(point);
    return Math.abs(h-floor)<=.235?h:floor;
  }
  return model.strideSlope=Math.max(-.48,Math.min(.48,(probe(1)-probe(-1))/.48));
}

// A single cached shoe stamp. The bright lip is compressed powder, the dark
// side catches less light. The heel and the forefoot leave separate treads.
function packedSnow(T,limit){
  const w=64,h=96,pixels=new Uint8Array(w*h*4);
  const clamp=t=>Math.min(1,Math.max(0,t));
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=(i+.5)*2/w-1,y=1-(j+.5)*2/h;
    const toe=Math.hypot((x-.042)/.635,(y-.355)/.452);
    const heel=Math.hypot((x+.035)/.493,(y+.493)/.292);
    const arch=Math.hypot((x+.127)/.391,(y+.135)/.42);
    const edge=Math.min(toe,heel,arch),idx=(i+j*w)*4;
    const inner=clamp((1.045-edge)*9);
    const contour=clamp(1-Math.abs(edge-.91)*5);
    const lip=clamp(1-Math.abs(edge-1.08)*7);
    const light=clamp(.5+x*.5+y*.34);
    const tread=toe<.84||heel<.76?clamp((Math.cos(y*38+Math.abs(x)*6)-.16)*3):0;
    const tone=clamp(.36-.17*contour*light+.43*lip*(1-light)+.22*tread+.18*(1-inner));
    pixels[idx]=tone*206;pixels[idx+1]=tone*212+17;pixels[idx+2]=tone*215+39;
    pixels[idx+3]=255*clamp(.61*inner+.29*contour+.61*lip-.13*tread);
  }
  const texture=new T.DataTexture(pixels,w,h);
  texture.colorSpace=T.SRGBColorSpace;
  texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;texture.needsUpdate=true;
  const plane=new T.PlaneGeometry(.242,.374);
  const depth=new T.InstancedBufferAttribute(new Float32Array(limit),1);
  depth.setUsage(T.DynamicDrawUsage);plane.setAttribute("imprint",depth);
  const material=new T.ShaderMaterial({
    uniforms:{sole:{value:texture}},transparent:true,depthWrite:false,polygonOffset:true,
    polygonOffsetFactor:-1,polygonOffsetUnits:-1,toneMapped:false,
    vertexShader:`
      attribute float imprint;
      varying vec2 soleUv;
      varying float pressed;
      void main(){
        soleUv=vec2(imprint<0.?1.-uv.x:uv.x,uv.y);
        pressed=abs(imprint);
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D sole;
      varying vec2 soleUv;
      varying float pressed;
      void main(){
        vec4 c=texture2D(sole,soleUv);
        c.a*=pressed;
        if(c.a<.008)discard;
        gl_FragColor=c;
        #include <colorspace_fragment>
      }`
  });
  return new T.InstancedMesh(plane,material,limit);
}

// One batch for player, friends and nearby residents. Save the actual planted
// shoe transform only once per step, never query the terrain a second time.
export function footWeather(T,parent){
  const local=44,limit=128,steps=Array.from({length:limit},()=>({at:-Infinity,matrix:new T.Matrix4()}));
  const spin=new T.Quaternion(),pose=new T.Euler(),scale=new T.Vector3(),point=new T.Vector3();
  let cursor=0,others=local,wet=false,previous=new WeakMap(),trail=null,lastDraw=-Infinity;
  const shapes={};
  function mesh(snow){
    const result=snow?packedSnow(T,limit):new T.InstancedMesh(new T.RingGeometry(.84,1,20),
      new T.MeshBasicMaterial({color:0xe3f4ff,opacity:.30,transparent:true,depthWrite:false,polygonOffset:true,
        polygonOffsetFactor:-1,polygonOffsetUnits:-1}),local);
    result.instanceMatrix.setUsage(T.DynamicDrawUsage);
    result.frustumCulled=false;result.visible=false;result.count=0;
    result.name=snow?"눈 발자국":"빗물 파문";
    parent.add(result);
    return result;
  }
  function step(actor,model,clock,snow,own){
    if(!model||!actor.stepping||!(model.stride>.35)||actor.sport||actor.bus||actor.daeguRide||actor.onBack||
       actor.seat!=null||actor.tumble||actor.coachStep!=null||actor.deckSeat||isCycling(actor)||
       actor.coast&&actor.coast.mode!=="walk"||clock-actor.jump<720||actor.parkStair||Math.abs(model.grade)>.15){
      if(model)previous.delete(model);return false;
    }
    const foot=model.phase<.5?0:1;
    if(previous.get(model)===foot)return false;
    previous.set(model,foot);
    const shoe=model.legs[foot],body=model.group,side=foot?1:-1;
    shoe.end.getWorldPosition(point);
    const mark=steps[own?cursor:others];
    if(own)cursor=(cursor+1)%local;
    else others=others+1<limit?others+1:local;
    const yaw=body.rotation.y;
    mark.at=clock;mark.side=side;
    point.y=body.position.y+.015;
    if(snow){
      // The stride can narrow at low speed. Preserve the stance when the
      // two shoes line up momentarily during a turn or a pose transition.
      const c=Math.cos(yaw),s=Math.sin(yaw);
      const lateral=(point.x-body.position.x)*c-(point.z-body.position.z)*s;
      const shift=side*Math.max(.113,Math.min(.192,side*lateral))-lateral;
      point.x+=c*shift+s*.021;point.z-=s*shift-c*.021;
      spin.setFromEuler(pose.set(-Math.PI/2-(model.grade||0),yaw+side*.094,0,"YXZ"));
      mark.matrix.compose(point,spin,scale.setScalar(own?1:.95));
    }else{
      mark.x=point.x;mark.y=point.y;mark.z=point.z;
    }
    return true;
  }
  return function stamps(actor,model,indoors,clock,weather,lightweight,walkers,models){
    const snow=weather.snow>.12||weather.roadSnow>.23,mode=snow?"snow":"rain";
    if(indoors||!model||!snow&&(lightweight||weather.rain<=.12&&!(weather.roadWetness>.22))){
      if(trail)trail.visible=false;
      wet=false;return;
    }
    if(mode!==wet||clock<lastDraw){
      if(trail)trail.visible=false;
      trail=shapes[mode]??=mesh(snow);
      wet=mode;previous=new WeakMap();lastDraw=-Infinity;
      for(const item of steps)item.at=-Infinity;
    }
    let changed=step(actor,model,clock,snow,true);
    if(snow&&walkers&&models){
      let slots=lightweight?3:8;
      for(const p of walkers){
        if(p===actor||!p.stepping||(p.x-actor.x)**2+(p.y-actor.y)**2>(lightweight?8:14)**2)continue;
        const m=models.get(p.id);
        if(!m?.group.visible||m===model)continue;
        changed=step(p,m,clock,true,false)||changed;
        if(!--slots)break;
      }
    }
    // Matrices for settled snow stay fixed. Slowly fill old impressions
    // as fresh snow falls, without a per-frame instance upload.
    if(snow&&!changed&&clock-lastDraw<125)return;
    lastDraw=clock;
    const span=snow?Math.round(21400-5600*(weather.snow||0)):495;
    const depth=trail.geometry.getAttribute("imprint");
    let count=0;
    for(const mark of steps){
      const age=(clock-mark.at)/span;
      if(age<0||age>=1)continue;
      if(snow){
        depth.setX(count,mark.side*(1-age*age*age));
      }else{
        const size=(.045+.19*age)*Math.min(1,(1-age)*5);
        point.set(mark.x,mark.y,mark.z);
        spin.setFromEuler(pose.set(-Math.PI/2,0,0));
        mark.matrix.compose(point,spin,scale.set(size,size,1));
      }
      trail.setMatrixAt(count++,mark.matrix);
    }
    trail.visible=count>0;trail.count=count;
    if(count){
      if(depth)depth.needsUpdate=true;
      trail.instanceMatrix.needsUpdate=true;
    }
  };
}
