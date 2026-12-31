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
    float mass = particle.w * particle.w;
    float speed = mix(11. + particle.w * 8., .43 + mass * 1.34, snow);
    float height = 12. - mod(age * speed, 12.);
    float fallTime = (12. - height) / speed;
    vec2 drift = wind * fallTime * mix(.65, .26 - mass * .13, snow);
    #if IS_SNOW == 1
      float wobble = age * (1.04 + particle.z * .8);
      drift += vec2(sin(wobble + particle.x), cos(wobble * .71 + particle.y)) * (.53 - mass * .28);
      // A small eddy shared by nearby flakes, independent of camera motion.
      drift += vec2(.53, .21) * sin(clock * .73 + dot(particle.xy,vec2(.23, .13)) - height * .41);
    #endif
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
    #if IS_SNOW == 1
      float depth=max(.65, -cameraPoint.z);
      float nearLayer=1. - smoothstep(1.0, 3.8, depth);
      gl_PointSize = clamp((1.12 + (5. + 15. * mass) / depth + nearLayer * 2.) * pixelRatio, 1.45, 18. * pixelRatio);
      opacity *= (1. - .45 * nearLayer) * (1. - .32 * smoothstep(6., 14., depth));
      opacity *= .93 + .07 * sin(wobble * 3. + particle.y);
    #endif
  }
`;

const FALL_COLOR = `
  varying float opacity;
  uniform vec3 tint;
  void main() {
    float alpha = opacity;
    #if IS_SNOW == 1
      vec2 uv = gl_PointCoord - .5;
      float r = length(uv * vec2(.96,1.09));
      alpha *= (1. - smoothstep(.10, .495, r)) * (.86 + .14 * (1. - smoothstep(.04,.24,r)));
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
// Tree batches use local city coordinates, including their actual ground level.
// Query fixed neighbourhoods instead of scanning the entire city's population.
export function crownIndex(){
  const cells=new Map(),cell=(x,z)=>x*65536+z;
  return {
    add(x,z,height,base=0){
      const key=cell(Math.floor(x/32),Math.floor(z/32));
      let records=cells.get(key);
      if(!records)cells.set(key,records=new Map());
      records.set(Math.round(x*4)*524288+Math.round(z*4),{x,z,height,base});
    },
    around(camera,near){
      const x=Math.floor(camera.x/32),z=Math.floor(camera.z/32);
      for(let a=x-1;a<=x+1;a++)for(let b=z-1;b<=z+1;b++){
        const records=cells.get(cell(a,b));if(!records)continue;
        for(const tree of records.values())if((tree.x-camera.x)**2+(tree.z-camera.z)**2<676)near.push(tree);
      }
    }
  };
}
export function leafDrift(T,parent,trees,index){
  let leaves,near=[],next=0,lastSeason="";
  const pose=new T.Object3D(),tint=new T.Color();
  return (clock,camera,season,weather,enabled)=>{
    if(!enabled||(!trees.length&&!index)||!["spring","autumn"].includes(season)){
      if(leaves)leaves.visible=false;return;
    }
    if(clock>=next||clock<next-700){
      next=clock+640;near=[];
      for(const tree of trees){
        if((tree.x-camera.x)**2+(tree.z-camera.z)**2<26*26)near.push(tree);
      }
      index?.around(camera,near);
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
        (tree.base??0)+.12+tree.height*.78*(1-u),tree.z+Math.cos(seed)+Math.cos(a*.82)*.4+weather.windZ*u*.33);
      const s=(season==="spring"?.039:.072)*Math.min(1,u*12,(1-u)*10);
      pose.rotation.set(a,.7*Math.sin(a),seed+t);pose.scale.set(s,s*.58,s);pose.updateMatrix();leaves.setMatrixAt(i,pose.matrix);
    }
    leaves.instanceMatrix.needsUpdate=true;
  };
}
export function makeSeasonFoliage(T) {
  const breeze={value:new T.Vector3()};
  const frost = new T.Color(0xd7e5ed);
  const blush={value:0};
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
        // Relative shading is computed per vertex so a tree keeps its faceted
        // silhouette at both LODs. Use the source normal, not the wind displacement.
        shader.fragmentShader="varying vec2 crownLight;\n"+shader.fragmentShader;
        shader.vertexShader="uniform vec3 breeze; varying vec2 crownLight;\n"+shader.vertexShader.replace("#include <project_vertex>",`
          #include <project_vertex>
          vec3 facetAxis=normal;
          #ifdef USE_INSTANCING
            facetAxis=mat3(instanceMatrix)*facetAxis;
          #endif
          facetAxis=mat3(modelMatrix)*facetAxis;
          facetAxis*=inversesqrt(max(1.e-6,dot(facetAxis,facetAxis)));
          crownLight=vec2(facetAxis.y*.5+.5,dot(facetAxis.xz,vec2(.38,.52)));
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
      if(kind==="leaf"){
        shader.uniforms.springMix=blush;
        shader.vertexShader="varying float orchard;\n"+shader.vertexShader.replace("#include <project_vertex>",`
          #include <project_vertex>
          vec4 centre=vec4(0.,0.,0.,1.);
          #ifdef USE_INSTANCING
            centre=instanceMatrix*centre;
          #else
            centre.xyz=transformed;
          #endif
          vec2 place=(modelMatrix*centre).xz;
          orchard=smoothstep(.24,.69,sin(place.x*.245+place.y*.116)*.62+cos(place.y*.357)*.46);
        `);
        shader.fragmentShader="uniform float springMix; varying float orchard;\n"+shader.fragmentShader;
      }
      shader.uniforms.seasonTint = tint;
      shader.uniforms.seasonBlend = blend;
      shader.fragmentShader = shader.fragmentShader.replace("#include <common>",
        "#include <common>\nuniform vec3 seasonTint;\nuniform float seasonBlend;").replace(
        "#include <color_fragment>", `#include <color_fragment>
          float foliageLight = .58 + dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)) * .86;
          diffuseColor.rgb = mix(diffuseColor.rgb, seasonTint * foliageLight, seasonBlend);
          ${kind==="leaf"?"diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.628,.714)*foliageLight*1.21,orchard*springMix);":""}
          ${kind==="leaf"||kind==="evergreen"?`
            float canopy=smoothstep(.04,.98,crownLight.x);
            vec3 depthTint=mix(vec3(.47,.63,.78),vec3(1.28,1.17,.98),canopy);
            diffuseColor.rgb*=depthTint*(1.+.10*crownLight.y);
          `:""}`);
    };
    material.customProgramCacheKey = () => "season-"+kind+(beforeKey ? "/"+beforeKey.call(material) : "");
  }
  function update(season, snow, clock=0, windX=0, windZ=0, animate=false) {
    breeze.value.set(animate?.046+Math.min(.11,Math.max(-.11,windX*.014)):0,
      animate?.019+Math.min(.11,Math.max(-.11,windZ*.014)):0,(clock%100000)/100000*Math.PI*40);
    const winter = season === "winter";
    blush.value=season==="spring"?.97:0;
    // These low-poly crowns also supply the silhouette above the short trunk.
    leafTint.value.setHex(winter ? 0x989b88 : season === "spring" ? 0x82c868 : 0x50a462);
    if (winter) leafTint.value.lerp(frost, snow * .72);
    leafMix.value = winter ? .94 : season === "spring" ? .88 : season === "summer" ? .85 : 0;
    groundTint.value.setHex(winter ? 0xc5c9bc : season === "spring" ? 0x89b965 : 0x619854);
    groundMix.value = winter ? .5 + snow * .3 : season === "autumn" ? snow * .38 : .73;
    evergreenTint.value.setHex(0xb5c9c8);
    evergreenMix.value = snow * .56 + (winter ? .07 : 0);
  }
  return { register, update };
}
