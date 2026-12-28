// One wide rear-facing pass serves all three optical crops. Never read
// pixels back to the CPU, mutate the main camera, or re-run shadow updates.
export function makeCarMirrors(T){
  const rear=new T.PerspectiveCamera(57,4,.15,110);
  const target=new T.WebGLRenderTarget(768,192,{depthBuffer:true,stencilBuffer:false});
  target.texture.name="유람 후방";
  const overlay=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const quad=new T.PlaneGeometry(2,2);
  const views=[0,-1,1].map(side=>{
    const material=new T.ShaderMaterial({
      uniforms:{road:{value:target.texture},side:{value:side},size:{value:new T.Vector2()}},
      vertexShader:`varying vec2 v;
        void main(){v=uv;gl_Position=vec4(position.xy*vec2(modelMatrix[0].x,modelMatrix[1].y)+modelMatrix[3].xy,0.,1.);}`,
      fragmentShader:`varying vec2 v;
        uniform sampler2D road;
        uniform vec2 size;
        uniform float side;
        void main(){
          vec2 p=(v-.5)*size;
          float r=size.y*.22;
          vec2 d=abs(p)-size*.5+r;
          float sd=length(max(d,0.))+min(max(d.x,d.y),0.)-r;
          if(sd>0.)discard;
          float edge=abs(side);
          // Invert X for a real mirror. A side window looks farther
          // out along the same rear frustum, overlapping the centre.
          vec2 st=vec2(.5-.304*side,.474)-(v-.5)*vec2(mix(.396,.338,edge),-mix(.367,.67,edge));
          vec3 c=texture2D(road,st).rgb;
          c=mix(c*vec3(.92,.983,1.06),vec3(.018,.029,.042),smoothstep(-3.5,-2.3,sd));
          c+=vec3(.3,.37,.44)*smoothstep(-1.5,-.33,sd)*(.38+.62*v.y);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      depthTest:false,depthWrite:false
    });
    const mesh=new T.Mesh(quad,material);
    mesh.frustumCulled=false;overlay.add(mesh);
    return {side,mesh};
  });
  let updated=-Infinity,previous,lastHeading=0,lastX=0,lastZ=0,lastMode,stillSince;
  function refresh(renderer,scene,now,mode,slow,x,y,z,heading,start){
    // Refresh sooner when turning. Still show moving traffic at a standstill.
    const degrees=Math.abs(((heading-lastHeading)%360+540)%360-180);
    const movement=(x-lastX)**2+(z-lastZ)**2;
    if(start!==previous||now<updated||degrees>=.2||movement>=.003)stillSince=now;
    const scale=degrees>5&&!slow ? .65 : now-stillSince>500 ? 1.45 : 1;
    const delay=(mode==="high"?86:mode==="medium"?125:190)*(slow?1.65:1)*scale;
    if(start===previous&&lastMode===mode&&now>=updated&&now-updated<delay)return;
    lastHeading=heading;lastMode=mode;lastX=x;lastZ=z;
    previous=start;updated=now;
    const w=mode==="high"?896:mode==="medium"?640:448;
    target.setSize(w,w/4);
    const r=heading*Math.PI/180,s=Math.sin(r),c=Math.cos(r);
    rear.position.set(x-s*2.16,y+1.34,z+c*2.16);
    rear.rotation.set(-.071,Math.PI-r,0,"YXZ");
    const old=renderer.getRenderTarget(),shadow=renderer.shadowMap.needsUpdate,background=scene.background;
    try{
      renderer.shadowMap.needsUpdate=false;
      scene.background=scene.fog.color;
      renderer.setRenderTarget(target);
      renderer.render(scene,rear);
    }finally{
      renderer.setRenderTarget(old);renderer.shadowMap.needsUpdate=shadow;scene.background=background;
    }
  }
  function draw(renderer){
    const {clientWidth:width,clientHeight:height}=renderer.domElement;
    if(!width||!height)return;
    for(const {side,mesh} of views){
      const w=side?Math.min(129,width*.159,height*.28):Math.min(262,width*.343,height*.59);
      const h=w/(side?2.04:4.31);
      mesh.scale.set(w/width,h/height,1);
      // Leave the travel HUD's central toolbar clear in landscape.
      const inset=width<620&&height>530?124:height<440?53:64;
      mesh.position.set(side*(1-(w+14)/width),side?-.116:1-(h+2*inset)/height,0);
      mesh.material.uniforms.size.value.set(w,h);
    }
    const clear=renderer.autoClear,reset=renderer.info.autoReset;
    try{
      renderer.autoClear=false;renderer.info.autoReset=false;
      renderer.render(overlay,ortho);
    }finally{renderer.autoClear=clear;renderer.info.autoReset=reset;}
  }
  function dispose(){target.dispose();quad.dispose();for(const {mesh} of views)mesh.material.dispose();}
  return {draw,refresh,dispose};
}
