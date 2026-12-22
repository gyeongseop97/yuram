// Work in metres per second. Open vehicles put the eye close to the road,
// so their lens response builds earlier. Keep a little headroom at top speed.
export function updateDriveView(lens,kind,speed,steer,dt){
  if(lens.kind!==kind){
    lens.kind=kind;lens.speed=speed;
    lens.rush=lens.cornerLean=lens.surge=0;
  }
  if(!kind||dt<=0)return;
  const car=kind==="car";
  const target=Math.min(1,(car?1.27:1.1)*-Math.expm1(-Math.max(0,speed-(car?2:1))/(car?37:14)));
  const turn=Math.max(-1,Math.min(1,steer*speed*(car?.31:.125)));
  const accel=Math.max(-1,Math.min(1,(speed-lens.speed)/(dt*10)));
  lens.rush+=(target-lens.rush)*-Math.expm1(-dt*6.5);
  lens.cornerLean+=(turn*lens.rush-lens.cornerLean)*-Math.expm1(-dt*7);
  lens.surge+=(accel*lens.rush-lens.surge)*-Math.expm1(-dt*8);
  lens.speed=speed;
}

// A single transparent mesh draws tapered streaks in the outer part of the viewport.
export function createRideWind(T,scene){
  const positions=[],corners=[],seeds=[],indices=[];
  for(let i=0;i<76;i++){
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
  const uniforms={power:{value:0},phase:{value:0},aspect:{value:1},water:{value:0},drift:{value:0},car:{value:0}};
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,toneMapped:false,
    vertexShader:`
      uniform float power,phase,aspect,water,drift,car;
      attribute vec2 corner,seed;
      varying vec2 stroke;
      varying float alpha;
      void main(){
        float clock=seed.x+phase*(.81+.39*seed.y);
        float age=fract(clock);
        float random=fract(sin(dot(seed+floor(clock),vec2(23.73,8.22)))*951.7);
        float swing=.34*(random-.5)+.025*sin(phase+seed.x*22.);
        vec2 dir=mat2(cos(swing),-sin(swing),sin(swing),cos(swing))*position.xy;
        dir/=max(abs(dir.x),abs(dir.y));
        vec2 screenDir=normalize(dir*vec2(aspect,1.));
        vec2 normal=vec2(-screenDir.y/aspect,screenDir.x)*min(1.,aspect);
        float start=.77-.21*power+.09*seed.y+.50*age*age;
        // Preserve the centre sightline and keep the dashboard readable.
        start+=car*(.026+.028*power);
        float span=(.075+.24*power+.025*water)*(.53+.72*random);
        float width=(.002+.005*power+.001*water)*(.6+.66*seed.y)*mix(.4,1.,corner.y);
        float distanceOut=start+corner.y*span;
        vec2 p=dir*distanceOut+vec2(drift,.042+.122*car)*(1.-distanceOut)+normal*corner.x*width;
        gl_Position=vec4(p,0.,1.);
        float density=smoothstep(seed.y*.64,seed.y*.64+.32,power);
        float side=mix(.48,1.,abs(screenDir.x));
        float road=mix(.26,1.,abs(screenDir.x))*(1.-.69*smoothstep(.22,.95,dir.y));
        alpha=mix(side,road,car)*density*power*(.49+.46*random)*smoothstep(0.,.31,age)*(1.-smoothstep(.54,.94,age));
        stroke=corner;
      }`,
    fragmentShader:`
      uniform float water;
      varying vec2 stroke;
      varying float alpha;
      void main(){
        float edge=abs(stroke.x);
        vec3 ink=mix(vec3(.92,.969,1.),vec3(.68,.94,1.),water);
        float feather=exp(-edge*edge*4.)*smoothstep(0.,.40,stroke.y)*(1.-smoothstep(.47,1.,stroke.y));
        gl_FragColor=vec4(ink,alpha*feather);
      }
    `
  });
  material.forceSinglePass=true;
  const mesh=new T.Mesh(geometry,material);
  mesh.name="ride-wind";mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=100000;
  scene.add(mesh);
  return function update(speed,dt,aspect,waterRide=false,turn=0,off=false,driving=false,openRide=false){
    if(off){mesh.visible=false;uniforms.power.value=0;return;}
    uniforms.car.value=driving?1:0;
    const onset=openRide?3.2:driving?6:waterRide?1.8:3.5;
    const target=-Math.expm1(-Math.max(0,speed-onset)/(openRide?10:driving?20:waterRide?7.4:12));
    const strength=uniforms.power.value+=(target-uniforms.power.value)*(-Math.expm1(-dt*(target>uniforms.power.value?6:4.6)));
    uniforms.aspect.value=aspect;
    uniforms.water.value+=((waterRide?1:0)-uniforms.water.value)*(-Math.expm1(-dt*10));
    uniforms.drift.value+=(turn*.42-uniforms.drift.value)*(-Math.expm1(-dt*6));
    uniforms.phase.value+=dt*(.64+(driving?3.45:2.45)*strength);
    mesh.visible=strength>.025;
  };
}
