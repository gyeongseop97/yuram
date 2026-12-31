import * as T from "three";

// Onset and response in m/s. Open rides feel fast well below motorway speeds.
const bands={
  car:[6,29],roadMoto:[4.5,19],river:[3,12],cycle:[2.7,7.4],skate:[2.6,7],
  luge:[4,14],sled:[4,14],glide:[4,12],surf:[2.6,7],ride:[4,15],water:[3.3,10],
  transit:[6,28],boat:[4,14],fast:[8,22]
};
export function speedStrength(kind,speed){
  const pair=bands[kind];
  return pair&&Number.isFinite(speed)?-Math.expm1(-Math.max(0,speed-pair[0])/pair[1]):0;
}

// Use rider translation, never mouse movement or frame-to-frame camera rotation.
// Signed 3D movement also covers vertical drops and looking out the side window.
export function speedLens(){
  const motion=new T.Vector4(),dir=new T.Vector3();
  let previous=null;
  return {motion,step(camera,kind,velocity,dt,cockpit=false){
    const speed=velocity.length(),goal=speedStrength(kind,speed);
    if(previous!==kind||!kind||dt>.35){motion.set(0,0,0,0);previous=kind;}
    if(!kind||!(dt>0)||!Number.isFinite(speed))return;
    motion.w+=(goal-motion.w)*-Math.expm1(-dt*(goal>motion.w?8:13));
    if(motion.w<.012){motion.set(0,0,0,0);return;}
    if(speed>.05){
      dir.copy(velocity).transformDirection(camera.matrixWorldInverse);
      const focal=camera.projectionMatrix.elements;
      motion.x=dir.x*focal[0]*.5;
      motion.y=dir.y*focal[5]*.5;
      motion.z=dir.z;
    }
    this.cockpit=cockpit;
  }};
}

// One exposure kernel in the existing HDR pass. Lower tiers only copy the
// displayed frame while moving and never render geometry a second time.
export const exposureGLSL=`
  uniform vec4 motion;
  uniform float cockpit;
  vec3 exposeMotion(vec2 uv,vec3 base,float z){
    if(motion.w<.015)return base;
    vec2 p=uv-.5;
    float mask=smoothstep(.135,.485,length(p*vec2(1.,.86)));
    mask*=mix(1.,smoothstep(.19,.54,uv.y),cockpit);
    #ifdef HAS_DEPTH
      mask*=smoothstep(1.95,3.5,z)*(1.-smoothstep(75.,165.,z));
    #endif
    if(mask<.012)return base;
    vec2 flow=motion.xy+p*motion.z;
    float amount=motion.w*mask;
    #ifdef HAS_DEPTH
      float nearField=.27+.73/(1.+.064*max(0.,z-4.));
    #else
      float nearField=.72;
    #endif
    vec2 radius=flow*(amount*nearField*.145/max(1.,length(flow)*1.8));
    if(dot(radius,radius)<.0000007)return base;
    vec3 accum=base;float weights=1.;
    #ifdef HAS_DEPTH
      const int count=6;
    #else
      const int count=3;
    #endif
    // Stagger neighbouring taps rather than repeating the outline of a
    // passing pedestrian at every sample. Stable screen noise, no time seed.
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
    for(int i=1;i<=count;i++){
      float t=(float(i)+jitter*.87)/(float(count)+.3);
      vec2 delta=radius*(t*(.69+.31*t));
      float w=1.-.78*t*t;
      vec2 front=uv+delta,back=uv-delta;
      vec2 blend=vec2(w);
      #ifdef HAS_DEPTH
        // Reject each side separately. A pole on one side shouldn't
        // cancel exposure on the entire stretch of asphalt opposite it.
        vec2 depths=vec2(depthAt(front),depthAt(back));
        blend*=1.-smoothstep(vec2(.18),vec2(.55),abs(depths-z)/z);
      #endif
      // Both render targets have a single level. Avoid implicit gradients
      // across silhouettes where adjacent pixels skip this loop.
      accum+=textureLod(colorMap,front,0.).rgb*blend.x+textureLod(colorMap,back,0.).rgb*blend.y;
      weights+=blend.x+blend.y;
    }
    return mix(base,accum/weights,smoothstep(.01,.38,amount));
  }
`;

export function lightSpeedPass(renderer){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const uniforms={motion:{value:null},cockpit:{value:0},colorMap:{value:null}};
  const material=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:"varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader:`varying vec2 st;uniform sampler2D colorMap;
      ${exposureGLSL}
      void main(){gl_FragColor=vec4(exposeMotion(st,texture2D(colorMap,st).rgb,0.),1.);}`});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);
  scene.add(quad);
  let frame;
  return {draw(lens){
    const {width,height}=renderer.domElement;
    if(frame?.image.width!==width||frame?.image.height!==height){
      frame?.dispose();
      frame=new T.FramebufferTexture(width,height);
      frame.magFilter=frame.minFilter=T.LinearFilter;
      uniforms.colorMap.value=frame;
    }
    uniforms.motion.value=lens.motion;
    uniforms.cockpit.value=+lens.cockpit;
    const reset=renderer.info.autoReset,clear=renderer.autoClear;
    try{
      renderer.copyFramebufferToTexture(frame);
      renderer.info.autoReset=renderer.autoClear=false;
      renderer.render(scene,camera);
    }finally{renderer.info.autoReset=reset;renderer.autoClear=clear;}
  },dispose(){frame?.dispose();material.dispose();quad.geometry.dispose();}};
}
