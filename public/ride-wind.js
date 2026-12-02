// A single transparent mesh draws tapered streaks in the outer part of the viewport.
export function createRideWind(T,scene){
  const positions=[],corners=[],seeds=[],indices=[];
  for(let i=0;i<36;i++){
    const angle=2*Math.PI*((i*.618034+.09)%1);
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
  const uniforms={power:{value:0},phase:{value:0},aspect:{value:1}};
  const material=new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,toneMapped:false,
    vertexShader:`
      uniform float power,phase,aspect;
      attribute vec2 corner,seed;
      varying float alpha,tint;
      void main(){
        vec2 dir=position.xy/max(abs(position.x),abs(position.y));
        vec2 screenDir=normalize(dir*vec2(aspect,1.));
        vec2 normal=vec2(-screenDir.y/aspect,screenDir.x);
        float age=fract(seed.x+phase*(.74+.48*seed.y));
        float start=.65+.12*seed.y+age*.52;
        float length=(.035+.20*power)*(.65+.55*seed.x);
        float width=(.00065+.0017*power)*(1.-.84*corner.y);
        vec2 p=dir*(start+corner.y*length)+normal*corner.x*width;
        gl_Position=vec4(p,0.,1.);
        float intensity=smoothstep(seed.y*.68,seed.y*.68+.30,power);
        alpha=intensity*power*(.35+.48*corner.y)*smoothstep(0.,.18,age)*(1.-smoothstep(.68,1.,age));
        tint=corner.y;
      }`,
    fragmentShader:`
      varying float alpha,tint;
      void main(){gl_FragColor=vec4(mix(vec3(.58,.81,.96),vec3(.98,1.,1.),tint),alpha);}
    `
  });
  material.forceSinglePass=true;
  const mesh=new T.Mesh(geometry,material);
  mesh.name="ride-wind";mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=100000;
  scene.add(mesh);
  return function update(speed,dt,aspect){
    if(!(speed>2)){mesh.visible=false;uniforms.power.value=0;return;}
    const target=-Math.expm1(-(speed-2)/14);
    const strength=uniforms.power.value+=(target-uniforms.power.value)*(-Math.expm1(-dt*11));
    uniforms.aspect.value=aspect;
    uniforms.phase.value+=dt*(.35+3.9*strength);
    mesh.visible=strength>.04;
  };
}
