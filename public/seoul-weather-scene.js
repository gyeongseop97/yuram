const FALL_SHADER = `
  attribute vec4 particle;
  uniform vec2 anchor, wind;
  uniform vec3 umbrella;
  uniform float clock, baseHeight, shelter, pixelRatio, strength;
  uniform vec2 shelterSize;
  varying float opacity;
  void main() {
    float snow = float(IS_SNOW);
    float age = clock + particle.z * 30.;
    float speed = mix(11. + particle.w * 8., .65 + particle.w * .85, snow);
    float height = 12. - mod(age * speed, 12.);
    float fallTime = (12. - height) / speed;
    vec2 drift = wind * fallTime * mix(.65, .27, snow);
    drift += vec2(sin(age * 1.65 + particle.x), cos(age * 1.12 + particle.y)) * .46 * snow;
    vec2 horizontal = mod(particle.xy + drift - anchor + 15., 30.) - 15.;
    vec3 world = vec3(anchor.x + horizontal.x, baseHeight + height, anchor.y + horizontal.y);
    world.y += position.x * (.25 + particle.w * .27) * (1. - snow);
    world.xz -= position.x * wind * .022 * (1. - snow);
    float distanceFromCamera = length(horizontal);
    float underUmbrella = 1. - shelter * (1. - smoothstep(shelterSize.x - .27, shelterSize.x, length(world.xz - umbrella.xz))) *
      (1. - smoothstep(shelterSize.y - .17, shelterSize.y, world.y - umbrella.y));
    vec4 cameraPoint = viewMatrix * vec4(world, 1.);
    opacity = (1. - smoothstep(10., 14.8, distanceFromCamera)) * underUmbrella *
      smoothstep(.30, 1.2, -cameraPoint.z) * mix(.35, .85, particle.w) * strength;
    gl_Position = projectionMatrix * cameraPoint;
    gl_PointSize = clamp((2.5 + 9.5 / max(1.2, -cameraPoint.z)) * (.62 + particle.w * .54) * pixelRatio, 2., 12.);
  }
`;

const FALL_COLOR = `
  varying float opacity;
  uniform vec3 tint;
  void main() {
    float alpha = opacity;
    #if IS_SNOW == 1
      alpha *= 1. - smoothstep(.18, .49, length(gl_PointCoord - .5));
    #endif
    if (alpha < .009) discard;
    gl_FragColor = vec4(tint, alpha);
    #include <colorspace_fragment>
  }
`;

export function addSeoulPrecipitation(T, parent) {
  const dayRain = new T.Color(0xa3c1d0), nightRain = new T.Color(0x81a1c9);
  const daySnow = new T.Color(0xf8fcff), nightSnow = new T.Color(0xc3d5ef);
  function build(snow, count) {
    let seed = snow ? 39763 : 84139;
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    const vertices = snow ? 1 : 2;
    const positions = new Float32Array(count * vertices * 3);
    const particles = new Float32Array(count * vertices * 4);
    for (let i = 0; i < count; i++) {
      const data = [random() * 30, random() * 30, random(), random()];
      for (let j = 0; j < vertices; j++) {
        positions[(i * vertices + j) * 3] = j;
        particles.set(data, (i * vertices + j) * 4);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.BufferAttribute(positions, 3));
    geometry.setAttribute("particle", new T.BufferAttribute(particles, 4));
    const uniforms = {
      anchor: { value: new T.Vector2() }, wind: { value: new T.Vector2() }, umbrella: { value: new T.Vector3() },
      clock: { value: 0 }, baseHeight: { value: 0 }, shelter: { value: 0 }, strength: { value: 0 },
      shelterSize: { value: new T.Vector2(.79,1.86) },
      pixelRatio: { value: 1 }, tint: { value: new T.Color() }
    };
    const material = new T.ShaderMaterial({
      defines: { IS_SNOW: Number(snow) }, vertexShader: FALL_SHADER,
      fragmentShader: FALL_COLOR, uniforms, transparent: true, depthWrite: false, toneMapped: false
    });
    const mesh = snow ? new T.Points(geometry, material) : new T.LineSegments(geometry, material);
    mesh.name = snow ? "Seoul weather snow" : "Seoul weather rain";
    mesh.frustumCulled = false;
    mesh.visible = false;
    parent.add(mesh);
    return { mesh, geometry, uniforms, count, vertices };
  }
  const rain = build(false, 1050);
  const snow = build(true, 720);
  return function update({ x, z, floor, walkerX=x, walkerZ=z, walkerFloor=floor,
    clock, atmosphere, sheltered, sharedShelter, inside, sparse, pixelRatio, night }) {
    function draw(effect, amount, dayColor, nightColor, alpha) {
      const { mesh, geometry, uniforms, count, vertices } = effect;
      mesh.visible = !inside && amount > .018;
      if (!mesh.visible) return;
      geometry.setDrawRange(0, Math.round(count * (.25 + amount * .75) * (sparse ? .62 : 1)) * vertices);
      uniforms.anchor.value.set(x, z);
      uniforms.wind.value.set(atmosphere.windX, atmosphere.windZ);
      uniforms.umbrella.value.set(walkerX, walkerFloor, walkerZ);
      uniforms.clock.value = (clock % 3600000) / 1000;
      uniforms.baseHeight.value = floor;
      uniforms.shelter.value = Number(sheltered);
      uniforms.shelterSize.value.set(sharedShelter?1.06:.79,sharedShelter?2.28:1.86);
      uniforms.pixelRatio.value = pixelRatio;
      uniforms.strength.value = alpha * Math.min(1, amount * 1.7);
      uniforms.tint.value.copy(dayColor).lerp(nightColor, night);
    }
    draw(rain, atmosphere.rain, dayRain, nightRain, .63);
    draw(snow, atmosphere.snow, daySnow, nightSnow, .86);
  };
}

// Follow actual tree locations, never the camera. Only one batch for nearby crowns.
export function leafDrift(T,parent,trees){
  let leaves,near=[],next=0,lastSeason="";
  const pose=new T.Object3D(),tint=new T.Color();
  return (clock,camera,season,weather,enabled)=>{
    if(!enabled||!trees.length||!["spring","autumn"].includes(season)){
      if(leaves)leaves.visible=false;return;
    }
    if(clock>=next||clock<next-700){
      next=clock+640;near=[];
      for(const tree of trees){
        if((tree.x-camera.x)**2+(tree.z-camera.z)**2<26*26)near.push(tree);
      }
      near.sort((a,b)=>(a.x-camera.x)**2+(a.z-camera.z)**2-(b.x-camera.x)**2-(b.z-camera.z)**2);
      near.length=Math.min(14,near.length);
    }
    if(!near.length){if(leaves)leaves.visible=false;return}
    if(!leaves){
      const plane=new T.CircleGeometry(1,5);
      leaves=new T.InstancedMesh(plane,new T.MeshLambertMaterial({side:T.DoubleSide}),84);
      leaves.frustumCulled=false;parent.add(leaves);
    }
    if(season!==lastSeason){
      const colors=season==="spring"?[0xffd5e1,0xffefec,0xffb3cc]:[0xd97127,0xeab448,0xb74524];
      for(let i=0;i<84;i++)leaves.setColorAt(i,tint.setHex(colors[i%3]));
      leaves.instanceColor.needsUpdate=true;lastSeason=season;
    }
    leaves.visible=true;leaves.count=near.length*6;
    for(let i=0;i<leaves.count;i++){
      const tree=near[Math.floor(i/6)],seed=tree.x+tree.z*3+(i%6)*4.31;
      const t=(clock%60000)/1000,u=(t*(8+(i%3))/60+Math.abs(seed))%1,a=t*2.2+seed;
      pose.position.set(tree.x+Math.sin(seed)*1.15+Math.sin(a)*.45+weather.windX*u*.33,
        .12+tree.height*.78*(1-u),tree.z+Math.cos(seed)+Math.cos(a*.82)*.4+weather.windZ*u*.33);
      const s=(season==="spring"?.039:.072)*Math.min(1,u*12,(1-u)*10);
      pose.rotation.set(a,.7*Math.sin(a),seed+t);pose.scale.set(s,s*.58,s);pose.updateMatrix();leaves.setMatrixAt(i,pose.matrix);
    }
    leaves.instanceMatrix.needsUpdate=true;
  };
}
export function makeSeasonFoliage(T) {
  const breeze={value:new T.Vector3()};
  const frost = new T.Color(0xd7e5ed);
  const leafTint = { value: new T.Color() }, leafMix = { value: 0 };
  const groundTint = { value: new T.Color() }, groundMix = { value: 0 };
  const evergreenTint = { value: new T.Color() }, evergreenMix = { value: 0 };
  function register(material, kind) {
    if (material.userData.seasonRegistered) return;
    material.userData.seasonFoliage = kind;
    material.userData.seasonRegistered = true;
    const [tint, blend] = kind === "leaf" ? [leafTint, leafMix] :
      kind === "evergreen" ? [evergreenTint, evergreenMix] : [groundTint, groundMix];
    // Ground textures and other effects may already be compiled into this material: run them first.
    const before = Object.hasOwn(material, "onBeforeCompile") ? material.onBeforeCompile : null;
    const beforeKey = Object.hasOwn(material, "customProgramCacheKey") ? material.customProgramCacheKey : null;
    material.onBeforeCompile = function (shader, renderer) {
      before?.call(this, shader, renderer);
      shader.uniforms.breeze=breeze;
      if(kind==="leaf"||kind==="evergreen"){
        shader.vertexShader="uniform vec3 breeze;\n"+shader.vertexShader.replace("#include <project_vertex>",`
          #include <project_vertex>
          if(dot(breeze.xy,breeze.xy)>.000001){
            vec4 crown=vec4(transformed,1.);
            #ifdef USE_INSTANCING
              crown=instanceMatrix*crown;
            #endif
            crown=modelMatrix*crown;
            float phase=dot(crown.xz,vec2(.36,.22))+breeze.z;
            float gust=sin(phase)*.66+sin(phase*2.3+crown.y*.58)*.26;
            gust+=sin(phase*3.7+crown.x*2.4+crown.z)*.08;
            vec2 bend=breeze.xy*gust*smoothstep(.35,5.,crown.y);
            mvPosition.xyz+=mat3(viewMatrix)*vec3(bend.x,0.,bend.y);
            gl_Position=projectionMatrix*mvPosition;
          }
        `);
      }
      shader.uniforms.seasonTint = tint;
      shader.uniforms.seasonBlend = blend;
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>",
        "#include <common>\nuniform vec3 seasonTint;\nuniform float seasonBlend;").replace(
        "#include <color_fragment>", `#include <color_fragment>
          float foliageLight = .58 + dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)) * .86;
          diffuseColor.rgb = mix(diffuseColor.rgb, seasonTint * foliageLight, seasonBlend);`);
    };
    material.customProgramCacheKey = () => "season-"+kind+(beforeKey ? "/"+beforeKey.call(material) : "");
  }
  function update(season, snow, clock=0, windX=0, windZ=0, animate=false) {
    breeze.value.set(animate?.046+Math.min(.11,Math.max(-.11,windX*.014)):0,
      animate?.019+Math.min(.11,Math.max(-.11,windZ*.014)):0,(clock%100000)/100000*Math.PI*40);
    const winter = season === "winter";
    // These low-poly crowns also supply the silhouette above the short trunk.
    leafTint.value.setHex(winter ? 0x989b88 : season === "spring" ? 0x9bc75f : 0x5eab52);
    if (winter) leafTint.value.lerp(frost, snow * .72);
    leafMix.value = winter ? .94 : season === "spring" ? .88 : season === "summer" ? .85 : 0;
    groundTint.value.setHex(winter ? 0xc5c9bc : season === "spring" ? 0x9abc69 : 0x71984f);
    groundMix.value = winter ? .5 + snow * .3 : season === "autumn" ? snow * .38 : .73;
    evergreenTint.value.setHex(0xb5c9c8);
    evergreenMix.value = snow * .56 + (winter ? .07 : 0);
  }
  return { register, update };
}
