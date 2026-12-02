// A single transparent mesh draws tapered streaks in the outer part of the viewport.
export function createRideWind(T,scene){
  const positions=[],corners=[],seeds=[],indices=[];
  for(let i=0;i<64;i++){
    // Pair a few strokes so the wind breaks into gusts around the frame.
    const spoke=i%4===3?i-1:i;
    const angle=2*Math.PI*((spoke*.618034+.09)%1)+(i%4===3?.035:0);
    for(const [side,end] of [[-1,0],[1,0],[-1,1],[1,1]]){
      positions.push(Math.cos(angle),Math.sin(angle),0);
      corners.push(side,end);
      seeds.push((i*.754878+.22)%1,(i*.381966+.37)%1);
    }
    const n=i*4;indices.push(n,n+1,n+2,n+2,n+1,n+3);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("corner",new T.Float32BufferAttribute(corners,2));
  geometry.setAttribute("seed",new T.Float32BufferAttribute(seeds,2));
  geometry.setIndex(indices);
  const uniforms={power:{value:0},phase:{value:0},aspect:{value:1},water:{value:0}};
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,toneMapped:false,
    vertexShader:`
      uniform float power,phase,aspect,water;
      attribute vec2 corner,seed;
      varying vec2 stroke;
      varying float alpha;
      void main(){
        vec2 dir=position.xy/max(abs(position.x),abs(position.y));
        vec2 screenDir=normalize(dir*vec2(aspect,1.));
        vec2 normal=vec2(-screenDir.y/aspect,screenDir.x)*min(1.,aspect);
        float age=fract(seed.x+phase*(.73+.45*seed.y));
        float start=.61+.075*seed.y+age*.34;
        float span=(.13+.26*power+.035*water)*(.65+.6*seed.x);
        float width=(.0045+.014*power+.0035*water)*(.7+.65*seed.y)*mix(.26,1.,corner.y);
        vec2 p=dir*(start+corner.y*span)+normal*corner.x*width;
        gl_Position=vec4(p,0.,1.);
        float density=smoothstep(seed.y*.50,seed.y*.50+.28,power);
        alpha=density*sqrt(power)*smoothstep(0.,.10,age)*(1.-smoothstep(.79,1.,age));
        stroke=corner;
      }`,
    fragmentShader:`
      uniform float water;
      varying vec2 stroke;
      varying float alpha;
      void main(){
        float edge=abs(stroke.x);
        vec3 rim=mix(vec3(.16,.28,.43),vec3(.035,.35,.48),water);
        vec3 core=mix(vec3(.94,.98,1.),vec3(.79,1.,1.),water);
        vec3 ink=mix(core,rim,smoothstep(.44,.78,edge));
        float feather=(1.-smoothstep(.81,1.,edge))*(1.-smoothstep(.78,1.,stroke.y));
        gl_FragColor=vec4(ink,alpha*feather);
      }
    `
  });
  material.forceSinglePass=true;
  const mesh=new T.Mesh(geometry,material);
  mesh.name="ride-wind";mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=100000;
  scene.add(mesh);
  return function update(speed,dt,aspect,waterRide=false){
    const onset=waterRide?1:2;
    if(!(speed>onset)){mesh.visible=false;uniforms.power.value=0;return;}
    const target=-Math.expm1(-(speed-onset)/(waterRide?6.5:10));
    const strength=uniforms.power.value+=(target-uniforms.power.value)*(-Math.expm1(-dt*11));
    uniforms.aspect.value=aspect;
    uniforms.water.value=waterRide?1:0;
    uniforms.phase.value+=dt*(.42+3.0*strength);
    mesh.visible=strength>.04;
  };
}
