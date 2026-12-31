// Shared pieces for the water around the walk: the stream, the palace ponds and the fountain basins.
import {cloudShader} from "./travel-sky.js";

// Value noise that stays crisp a few thousand metres from the origin.
export const waterNoise=`
  float hash(vec2 p){p=fract(p*vec2(.1371,.0917)+.13);p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x*7.31);}
  vec2 hash2(vec2 p){float n=hash(p);return vec2(n,hash(p*1.31+n*5.7+2.9));}
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
  }
  float fbm(vec2 p){return .56*noise(p)+.29*noise(p*2.07+3.1)+.15*noise(p*4.31+7.7);}`;

// Distance to the nearest cell centre, the gap to the next one, and a tone for the cell.
// The gap is small along cell borders, which draws both pebble joints and nets of light.
export const waterCells=`
  vec3 cells(vec2 p){
    vec2 i=floor(p),f=fract(p);float best=8.,next=8.,tone=0.;
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 g=vec2(float(x),float(y)),o=hash2(i+g);float d=length(g+o-f);
      if(d<best){next=best;best=d;tone=o.x;}else if(d<next)next=d;
    }
    return vec3(best,next-best,tone);
  }`;

const vertexShader=`
  varying vec3 point;
  #include <fog_pars_vertex>
  void main(){
    point=(modelMatrix*vec4(position,1.)).xyz;
    vec4 mvPosition=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }`;
// The sky and the weather every stretch of water lies under. The world points these at its own
// values once (linkWaterLight in world3d), so a pond shows the sunset, the clouds and the sun
// that actually stand over it. Every water material holds these same uniform objects.
let light;
export function waterLight(T){
  return light??={
    skyLow:{value:new T.Color(0xcce4f0)},skyHigh:{value:new T.Color(0x367ec5)},skyGlow:{value:new T.Color(0xffa978)},
    // Where the sun stands in the sky, and the direction of the light that casts the shadows.
    solar:{value:new T.Vector3(-.6,.66,.34)},sunDir:{value:new T.Vector3(-.616,.695,.372)},
    // Colour and strength of the sparkle: the sun by day, the moon by night, dimmed under cloud.
    sunTint:{value:new T.Color(1,.95,.8)},
    // Twilight, how far the clouds have drifted, and how brightly they are lit.
    skyState:{value:new T.Vector3(0,0,1)},surfaceTier:{value:2},
    // How far the wind has carried the ripples (metres, x and z), how hard it blows, and the rain.
    surfaceWeather:{value:new T.Vector2()},streetTime:{value:0},breeze:{value:new T.Vector4(0,0,1,0)},
    cloudMap:{value:null},
    // The mirror image still water keeps of its surroundings: see water-mirror.js.
    mirrorMap:{value:null},mirrorMatrix:{value:new T.Matrix4()},mirrorPlane:{value:new T.Vector3()}
  };
}
// Still water that can hold a mirror image, and a hook that tells the mirror which of it is on screen.
export const stillWater={materials:new Set(),seen:null};

// The sky as the water mirrors it, the share of it the surface returns, the sun's glints and the
// rings of the rain. Needs the noise above and the clock uniform of the material that includes it.
export const waterSkyShader=`
  uniform vec3 skyLow,skyHigh,skyGlow,solar,sunDir,sunTint,skyState;
  uniform vec4 breeze;
  uniform float surfaceTier;
  ${cloudShader}
  // The sky as the dome overhead paints it, clouds and sunset included.
  vec3 skyAt(vec3 d){
    vec3 sky=mix(skyLow,skyHigh,smoothstep(-.06,.54,d.y));
    float glow=(1.-smoothstep(.03,.46,abs(d.y)))*pow(max(0.,dot(d,solar)),2.5);
    sky=mix(sky,skyGlow,skyState.x*glow*.74);
    if(surfaceTier<.5)return sky;
    return cloudscape(sky,d,skyState.y,skyState.z,skyState.x*(.38+.62*glow));
  }
  vec3 waterSkyRay(vec3 ray){
    return skyAt(normalize(vec3(ray.x,max(.015,ray.y),ray.z)));
  }`;
export const waterSurface=waterSkyShader+`
  vec3 mirrored(vec3 mirror,vec2 p,float banks){
    vec3 d=normalize(vec3(mirror.x,max(mirror.y,.015),mirror.z));
    vec3 sky=skyAt(d);
    // Low in the reflection stand the trees and walls around the water, as dark as the day is dim.
    vec3 shade=vec3(.17,.24,.14)*dot(skyLow,vec3(.3,.5,.2));
    return mix(sky,shade,banks*(1.-smoothstep(.05,.26,d.y+(noise(p*.8)-.5)*.07)));
  }
  vec3 glints(vec3 eye,vec3 normal,vec2 p,float speed){
    if(surfaceTier<.5)return sunTint*(.34*pow(max(0.,dot(reflect(-eye,normal),sunDir)),30.));
    vec3 crisp=normalize(normal+vec3(noise(p*23.-clock*speed)-.5,0.,noise(p*23.+41.-clock*speed*.9)-.5)*.16);
    float glint=pow(max(0.,dot(reflect(-eye,crisp),sunDir)),170.)*2.4+pow(max(0.,dot(reflect(-eye,normal),sunDir)),22.)*.22;
    return sunTint*glint*(1.-.77*smoothstep(.06,.44,length(fwidth(p))));
  }
  // Rings spreading from raindrops: one drop to a cell, each on its own clock. Returns a slope.
  vec2 rainRings(vec2 p){
    if(surfaceTier<1.5)return vec2(0.);
    vec2 sum=vec2(0.);
    for(int k=0;k<2;k++){
      vec2 q=p*(k==0?1.7:2.9)+float(k)*17.3;
      vec2 cell=floor(q),f=fract(q)-.5;
      vec2 spot=(hash2(cell)-.5)*.5;
      float t=fract(clock*(.85+.5*hash(cell+7.3))+hash(cell*1.7+3.1));
      vec2 d=f-spot;
      float r=length(d),x=r-t*.40;
      float ring=sin(x*40.)*exp(-x*x*210.)*(1.-t)*(1.-t)*(1.-smoothstep(.36,.5,max(abs(f.x),abs(f.y))));
      sum+=d/max(r,.002)*ring;
    }
    return sum;
  }`;
const finish=`
  #include <colorspace_fragment>
  #include <fog_fragment>`;

function material(T,uniforms,fragmentShader){
  const made=new T.ShaderMaterial({
    uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{clock:{value:0},night:{value:0}},uniforms]),
    fog:true,vertexShader,fragmentShader
  });
  // Shared by reference, not copied: one update a frame reaches every surface.
  Object.assign(made.uniforms,waterLight(T));
  // 정점을 옮기지 않고 빈틈없이 칠하는 면이다. 깊이 가림막(depth-cover.js)이 이 표시를 보고 물 밑의 바닥을 걸러 낸다.
  made.userData.steadyDepth=true;
  return made;
}

// Still water for a pond: green and deep, with weed and silt showing faintly from above,
// a slow ripple from the wind, and the sky and the trees around it mirrored in the surface.
// flow is the speed, in metres a second, at which a river carries its ripples along.
export function pondWater(T,wake=false,{flow=[0,0]}={}){
  const wakeUniforms=wake?{wakeMap:{value:null},wakeFrame:{value:new T.Vector3()}}:{};
  const pond=material(T,{...wakeUniforms,flow:{value:new T.Vector2(...flow)}},`
    ${wake?"#define BOAT_WAKE":""}
    #ifdef BOAT_WAKE
      uniform sampler2D wakeMap;
      uniform vec3 wakeFrame;
    #endif
    uniform float clock,night;
    uniform vec2 flow;
    uniform sampler2D mirrorMap;
    uniform mat4 mirrorMatrix;
    uniform vec3 mirrorPlane;
    varying vec3 point;
    #include <fog_pars_fragment>
    ${waterNoise}
    ${waterSurface}
    // Three sizes of ripple, each carried by the wind at its own pace.
    float swell(vec2 p,float fine){
      vec2 d=breeze.xy;
      return fbm(p*.55-d*.17)*.60+fbm(p*1.7+vec2(d.y,-d.x)*.21+d*.07+9.)*.30
        +noise(p*5.2-d*.5+vec2(clock*.11,-clock*.08))*.10*fine;
    }
    void main(){
      vec2 spot=point.xz,p=spot-flow*clock;
      vec3 toEye=cameraPosition-point;
      float range=length(toEye);
      // Ripples finer than a pixel would only glitter: far away they melt into the sheen.
      float fine=1.-smoothstep(.10,.60,length(fwidth(spot)));
      float e=.09,h=swell(p,fine);
      vec2 slope=vec2(swell(p+vec2(e,0.),fine)-h,swell(p+vec2(0.,e),fine)-h)/e;
      // The wind ruffles the pond in drifting bands and leaves glassy water between them.
      float ruffle=mix(.035,.21,smoothstep(.32,.68,fbm(p*.075-breeze.xy*.03)));
      slope*=ruffle*breeze.z;
      if(breeze.w>.01&&range<42.)slope+=(1.-smoothstep(24.,42.,range))*rainRings(spot)*breeze.w*.5;
      #ifdef BOAT_WAKE
        // Height gradients act before Fresnel, refraction and specular
        // lighting. Land, docks and boat geometry retain their normal depth.
        vec2 crestFoam=vec2(0.);
        if(wakeFrame.z>0.){
          vec2 d=(spot-wakeFrame.xy)*wakeFrame.z;
          float r=max(abs(d.x),abs(d.y));
          if(r<.49){
            vec4 h=texture2D(wakeMap,d+.5);
            float blend=1.-smoothstep(.37,.49,r);
            slope+=(h.rg-vec2(128./255.))*1.45*blend;
            crestFoam=h.ba*blend;
          }
        }
      #endif
      vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
      vec3 eye=toEye/range;
      float facing=clamp(dot(normal,eye),0.,1.);
      vec2 bed=spot-eye.xz/max(eye.y,.35)*.5-normal.xz*1.4;
      float weed=smoothstep(.35,.80,fbm(bed*.33+3.));
      vec3 ground=mix(vec3(.19,.19,.12),vec3(.07,.14,.06),weed)*(.72+.56*noise(bed*2.3));
      vec3 through=exp(-vec3(2.35,1.04,1.32)*(.5/max(.4,facing)));
      vec3 body=ground*mix(.10,.55,1.-night)*through+mix(vec3(.019,.087,.084),vec3(.006,.020,.030),night);
      float fresnel=.02+.98*pow(1.-facing,5.);
      vec3 ray=reflect(-eye,normal);
      // What stands round the water: seen for real where a mirror image is kept of this level,
      // and guessed as a dark line of trees and walls where none is.
      float held=mirrorPlane.y*(1.-smoothstep(.6,1.2,abs(point.y-mirrorPlane.x)));
      vec3 image=mirrored(ray,p,1.-held);
      // A ripple tilts the ray, so it lands on the scene a little to one side of the calm image.
      vec4 at=mirrorMatrix*vec4(point+vec3(ray.x,max(ray.y,.02),ray.z)*max(range,6.),1.);
      vec2 uv=at.xy/max(at.w,.0001),margin=min(uv,1.-uv);
      vec4 seen=held>.001?textureLod(mirrorMap,uv,0.):vec4(0.);
      image=mix(image,seen.rgb,seen.a*held*step(0.,at.w)*smoothstep(0.,.05,min(margin.x,margin.y)));
      vec3 color=mix(body,image,.066+.934*fresnel)+glints(eye,normal,p,1.1);
      #ifdef BOAT_WAKE
        if(crestFoam.x+crestFoam.y>.002){
          float bubbles=noise(spot*14.+vec2(.69,-.84)*clock);
          float torn=noise(spot*3.7+vec2(-.34,.26)*clock);
          float streak=crestFoam.y*(.41+torn*.65);
          float foam=smoothstep(.38,.77,streak+bubbles*.47)*smoothstep(0.,.135,streak);
          float rim=crestFoam.x*(.20+.24*torn);
          vec3 white=mix(vec3(.80,.97,1.),vec3(.13,.24,.32),night);
          color=mix(color,white,min(.92,foam*.79+rim+streak*.21));
        }
      #endif
      gl_FragColor=vec4(color,1.);
      ${finish}
    }`);
  // The mirror learns from this which still water is in view, and hides it while it looks up.
  stillWater.materials.add(pond);
  pond.onBeforeRender=(renderer,scene,camera,geometry,object)=>stillWater.seen?.(object,camera);
  return pond;
}

// Clear, shallow water in a basin or a channel: the stone floor shows through with a bright net
// of light on it, and the surface is kept lively by the jets. bed holds the two stone tones,
// tile the number of paving stones per metre, tint the colour the water lends the floor.
export function basinWater(T,{bed=[0x9da39c,0xc3c6bb],tile=2.2,tint=0x2f8f9a,depth=.22}={}){
  return material(T,{bedDark:{value:new T.Color(bed[0])},bedLight:{value:new T.Color(bed[1])},
    tint:{value:new T.Color(tint)},tile:{value:tile},depth:{value:depth}},`
    uniform float clock,night,tile,depth;
    uniform vec3 bedDark,bedLight,tint;
    varying vec3 point;
    #include <fog_pars_fragment>
    ${waterNoise}
    ${waterCells}
    ${waterSurface}
    float swell(vec2 p){
      float t=clock;
      return fbm(p*1.9+vec2(t*.34,-t*.27))*.55+fbm(p*4.6+vec2(-t*.62,t*.48)+9.)*.30+noise(p*11.+vec2(t*1.1,t*.9))*.15;
    }
    void main(){
      vec2 p=point.xz;
      float e=.05,h=swell(p);
      vec2 slope=vec2(swell(p+vec2(e,0.))-h,swell(p+vec2(0.,e))-h)/e;
      slope*=.06;
      if(breeze.w>.01)slope+=rainRings(p)*breeze.w*.5;
      vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
      vec3 eye=normalize(cameraPosition-point);
      float facing=clamp(dot(normal,eye),0.,1.);
      vec2 bed=p-eye.xz/max(eye.y,.35)*depth*.72-normal.xz*depth*2.2;
      vec2 stone=bed*tile,joint=abs(fract(stone)-.5);
      vec3 ground=mix(bedDark,bedLight,hash(floor(stone)))*(1.-.30*smoothstep(.43,.49,max(joint.x,joint.y)));
      vec2 warp=vec2(fbm(bed*1.3+clock*.14),fbm(bed*1.3+17.-clock*.16));
      float net=cells(bed*2.1+warp*1.4+vec2(clock*.12,-clock*.09)).y;
      float fine=cells(bed*4.4-warp+vec2(-clock*.21,clock*.17)).y;
      float caustic=pow(1.-smoothstep(0.,.26,net),3.4)*.8+pow(1.-smoothstep(0.,.22,fine),4.)*.35;
      float day=1.-night,way=depth/max(.4,facing);
      vec3 lit=ground*(mix(.16,.66,day)+caustic*mix(.10,.95,day));
      vec3 clear=mix(vec3(1.),tint*2.2,clamp(way*1.7,0.,.85));
      vec3 body=lit*clear+tint*mix(.10,.03,night)*clamp(way*2.,0.,1.);
      float fresnel=.02+.98*pow(1.-facing,5.);
      vec3 color=mix(body,mirrored(reflect(-eye,normal),p,0.),fresnel)+glints(eye,normal,p,1.8);
      gl_FragColor=vec4(color,1.);
      ${finish}
    }`);
}

// A jet of water: a clear, bright column with streaks racing along it, breaking up toward its end.
// The geometry's uv runs around the jet in x and along it, from nozzle to splash, in y.
export function jetWater(T){
  const {skyLow,sunTint}=waterLight(T);
  return new T.ShaderMaterial({
    uniforms:{clock:{value:0},night:{value:0},skyLow,sunTint},transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      varying vec2 along;
      varying float rim;
      void main(){
        along=uv;
        vec4 p=vec4(position,1.);
        vec3 n=normal;
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
          mat3 basis=mat3(instanceMatrix);
          n=basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])));
        #endif
        vec4 mvPosition=modelViewMatrix*p;
        rim=1.-abs(dot(normalize(normalMatrix*n),normalize(-mvPosition.xyz)));
        gl_Position=projectionMatrix*mvPosition;
      }`,
    fragmentShader:`
      uniform float clock,night;
      uniform vec3 skyLow,sunTint;
      varying vec2 along;
      varying float rim;
      ${waterNoise}
      void main(){
        float run=along.y*7.-clock*5.2;
        float streak=fbm(vec2(along.x*5.,run))*.6+noise(vec2(along.x*13.,run*2.3))*.4;
        // Solid at the nozzle, torn into drops as it falls.
        float broken=smoothstep(.45,1.,along.y);
        float body=mix(1.,smoothstep(.34,.62,streak),broken);
        float white=clamp(rim*.64+streak*.36+broken*.21,0.,1.);
        // Clear water takes its colour from the sky it bends toward the eye.
        vec3 color=mix(mix(vec3(.39,.64,.72),skyLow,.30),vec3(1.),white);
        color=mix(color,color*vec3(.46,.58,.78),night);
        // Here and there a drop throws the sun straight back.
        float spark=smoothstep(.80,.97,noise(vec2(along.x*29.,run*5.3)))*(.35+.65*broken);
        color+=sunTint*spark*.55;
        gl_FragColor=vec4(color,min(1.,body*(.22+.52*white)+spark*.25)*(1.-smoothstep(.93,1.,along.y)));
        #include <colorspace_fragment>
      }`
  });
}
// Drops strung along a jet's flight (an InstancedMesh of stretched spheres). Each is a glassy bead,
// clear through its middle and bright at the rim where it bends the sky toward the eye, so the
// string reads as one stream of water rather than a row of painted pellets. Tints with instanceColor.
export function beadWater(T,color=0xc4ecf4){
  const {skyLow,sunTint,sunDir}=waterLight(T);
  return new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(color)},skyLow,sunTint,sunDir},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 facet,sight,hue;
      void main(){
        vec4 p=vec4(position,1.);
        vec3 n=normal;
        hue=vec3(1.);
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
          mat3 basis=mat3(instanceMatrix);
          n=basis*(normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])));
        #endif
        #ifdef USE_INSTANCING_COLOR
          hue=instanceColor;
        #endif
        vec4 mvPosition=modelViewMatrix*p;
        facet=normalize(normalMatrix*n);sight=normalize(-mvPosition.xyz);
        gl_Position=projectionMatrix*mvPosition;
      }`,
    fragmentShader:`
      uniform vec3 tint,skyLow,sunTint,sunDir;
      varying vec3 facet,sight,hue;
      void main(){
        vec3 n=normalize(facet),v=normalize(sight);
        float rim=1.-abs(dot(n,v));
        vec3 color=mix(mix(tint,skyLow,.25),vec3(1.),rim*.8)*hue;
        // The sun, seen in view space, glints off the side of each bead.
        float glint=pow(max(0.,dot(reflect(-v,n),normalize((viewMatrix*vec4(sunDir,0.)).xyz))),40.);
        color+=sunTint*glint*.9;
        gl_FragColor=vec4(color,min(1.,mix(.26,.86,pow(rim,1.3))+glint*.5));
        #include <colorspace_fragment>
      }`
  });
}
// A round, tapering tube along path(t), t from 0 to 1, with the uv a jet's water needs.
export function jetTube(T,path,{from=.03,to=.05,segments=16,sides=6}={}){
  const positions=[],normals=[],uvs=[],indices=[];
  const point=new T.Vector3(),ahead=new T.Vector3(),tangent=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3(),out=new T.Vector3();
  for(let i=0;i<=segments;i++){
    const t=i/segments;
    path(t,point);path(Math.min(1,t+.02),ahead);
    if(t>.98){path(t-.02,tangent);tangent.subVectors(point,tangent);}else tangent.subVectors(ahead,point);
    tangent.normalize();
    side.set(tangent.z,0,-tangent.x);
    if(side.lengthSq()<1e-6)side.set(1,0,0);
    side.normalize();up.crossVectors(side,tangent);
    const radius=from+(to-from)*t;
    for(let j=0;j<=sides;j++){
      const angle=j/sides*Math.PI*2;
      out.copy(side).multiplyScalar(Math.cos(angle)).addScaledVector(up,Math.sin(angle));
      positions.push(point.x+out.x*radius,point.y+out.y*radius,point.z+out.z*radius);
      normals.push(out.x,out.y,out.z);uvs.push(j/sides,t);
    }
  }
  for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){
    const a=i*(sides+1)+j,b=a+sides+1;
    indices.push(a,b,a+1,a+1,b,b+1);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("normal",new T.Float32BufferAttribute(normals,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  return geometry;
}

// Keeps a set of water materials in step with the clock and the darkness of the night.
export function tickWater(materials,seconds,night){
  for(const {uniforms} of materials){uniforms.clock.value=seconds;uniforms.night.value=night;}
}
