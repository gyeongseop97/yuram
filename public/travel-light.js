import * as T from "three";
import {lightingSamples} from "./edge-quality.js";

function lightNoise(){
  const data=new Uint8Array(128*128);
  let seed=431;
  for(let i=0;i<data.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed>>>24;
  }
  const map=new T.DataTexture(data,128,128,T.RedFormat);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=map.needsUpdate=true;return map;
}

// Use the main pass depth and HDR colour. No second traversal of the city,
// light probes or normal buffer. The effect is only allocated in High.
export function travelLight(renderer){
  if(!renderer.extensions?.has("EXT_color_buffer_float"))return null;
  const samples=lightingSamples(renderer,matchMedia("(pointer:coarse)").matches);
  const target=new T.WebGLRenderTarget(1,1,{
    samples:0,
    type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
    minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false
  });
  const surface=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1);
  // Downsample only luminous pixels before filtering, so a dark roof cannot glow.
  const glow=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,generateMipmaps:false});
  const glowPass=new T.ShaderMaterial({depthTest:false,depthWrite:false,
    uniforms:{hdr:{value:target.texture},stepUV:{value:new T.Vector2()}},
    vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 st;uniform sampler2D hdr;uniform vec2 stepUV;
      vec3 hot(vec2 offset){
        vec3 rgb=texture2D(hdr,st+stepUV*offset).rgb;
        return min(rgb,vec3(5.))*smoothstep(.46,1.3,max(rgb.r,max(rgb.g,rgb.b)));
      }
      void main(){gl_FragColor=vec4(.25*(hot(vec2(-1.,-1.))+hot(vec2(1.,1.))+hot(vec2(1.,-1.))+hot(vec2(-1.,1.))),1.);}`});
  const uniforms={
    glowMap:{value:glow.texture},
    edgeWeight:{value:1},grain:{value:lightNoise()},eye:{value:new T.Vector3()},rays:{value:new T.Matrix3()},
    solar:{value:new T.Vector3()},weather:{value:new T.Vector4()},travel:{value:new T.Vector3()},
    eyeExposure:{value:1},colorMap:{value:target.texture},depthMap:{value:target.depthTexture},
    pixel:{value:new T.Vector2()},clip:{value:new T.Vector2()},focal:{value:1},sun:{value:1}
  };
  const material=new T.ShaderMaterial({
    depthWrite:false,depthTest:false,uniforms,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D colorMap,depthMap,grain,glowMap;
      uniform mat3 rays;
      uniform vec3 eye,solar,travel;
      uniform vec4 weather;
      uniform vec2 pixel,clip;
      uniform float focal,sun,edgeWeight,eyeExposure;
      varying vec2 st;
      float depthAt(vec2 p){
        float depth=texture2D(depthMap,p).r;
        return clip.x/(clip.y-depth);
      }
      float travelLuma(vec3 c){return dot(c,vec3(.24,.66,.10));}
      // Compare opposite depths: a continuous sloping surface cancels out.
      // Reject distant foreground silhouettes to avoid dark halos around people.
      float shade(vec2 v,float z,float radius){
        vec2 d=z-vec2(depthAt(st+v),depthAt(st-v));
        // A pair straddling a silhouette is not a contact. Reject the
        // entire pair, including its far-side slope, at a depth break.
        float gap=max(abs(d.x),abs(d.y));
        float continuity=1.-smoothstep(radius*.48,radius*1.15,gap);
        return continuity*clamp((d.x+d.y)/radius-.055,0.,1.);
      }
      void main(){
        vec3 center=texture2D(colorMap,st).rgb;
        vec3 a=texture2D(colorMap,st+pixel*vec2(-.65,.65)).rgb;
        vec3 b=texture2D(colorMap,st+pixel*vec2(.65,.65)).rgb;
        vec3 c=texture2D(colorMap,st+pixel*vec2(-.65,-.65)).rgb;
        vec3 d=texture2D(colorMap,st+pixel*vec2(.65,-.65)).rgb;
        // Resolve along the contour, not across the silhouette. Relative
        // contrast catches dark eaves as well as bright railings. Never sample
        // history, so moving characters and camera turns leave no trails.
        vec4 l=vec4(travelLuma(a),travelLuma(b),travelLuma(c),travelLuma(d));
        float mid=travelLuma(center);
        float hi=max(mid,max(max(l.x,l.y),max(l.z,l.w)));
        float lo=min(mid,min(min(l.x,l.y),min(l.z,l.w)));
        vec3 color=center;
        float contrast=(hi-lo)/(.045+hi);
        if(contrast>.095){
          vec2 tangent=vec2(l.x+l.y-l.z-l.w,l.x+l.z-l.y-l.w);
          vec2 dir=tangent/(max(abs(tangent.x),abs(tangent.y))+.025*(hi+.02));
          vec2 v=pixel*dir;
          vec3 closePair=.5*(texture2D(colorMap,st-.48*v).rgb+texture2D(colorMap,st+.48*v).rgb);
          vec3 farPair=.5*(texture2D(colorMap,st-1.36*v).rgb+texture2D(colorMap,st+1.36*v).rgb);
          vec3 line=mix(closePair,farPair,.44);
          float level=travelLuma(line);
          if(level<lo||level>hi)line=closePair;
          // Crossed or very fine diagonals have no stable tangent.
          float subpixel=smoothstep(.24,.81,abs(mid-dot(l,vec4(.25)))/max(hi-lo,.0001));
          line=mix(line,.25*(a+b+c+d),.32*subpixel);
          color=mix(center,line,edgeWeight*smoothstep(.095,.40,contrast));
        }
        float z=depthAt(st);
        // A short exposure only at the periphery. Project translation onto
        // the current view, so looking sideways streaks scenery laterally.
        // Exclude the cockpit, the player and the area used to read signs.
        float edge=smoothstep(.18,.49,length((st-.5)*vec2(1.,.84)));
        if(edge>0.&&z>2.25&&z<52.&&dot(travel,travel)>0.){
          vec2 flow=(travel.xy+(st-.5)*travel.z)/(pixel*z);
          float extent=length(flow);
          // Symmetric exposure along the projected motion. Distant scenery,
          // instruments and the vanishing point retain the original sample.
          vec2 tap=pixel*flow*(9./max(9.,extent));
          vec3 streak=.36*(texture2D(colorMap,st+tap*.31).rgb+texture2D(colorMap,st-tap*.31).rgb)
                     +.14*(texture2D(colorMap,st+tap*.85).rgb+texture2D(colorMap,st-tap*.85).rgb);
          float weight=.82*edge*smoothstep(.6,4.,extent)*smoothstep(2.25,4.,z);
          color=mix(color,streak,weight);
        }
        vec3 ray=rays*vec3((st-.5)/(pixel*focal),-1.);
        // Differentiate before adding the camera's large world offset. At
        // regional map coordinates the rounded absolute positions otherwise
        // produce crawling highlights as the camera follows a vehicle.
        vec3 relative=ray*z;
        vec3 world=eye+relative;

        vec3 view=normalize(ray);
        float dist=length(ray)*z;
        float facing=max(dot(solar,view),0.);
        float outdoors=weather.x;
        float direct=sun*outdoors*(1.-weather.y*.88);
        // Project two scales of cloud cover along the light. The pattern stays
        // fixed to the ground during camera turns, with only a slow wind drift.
        vec2 field=(world.xz-solar.xz*world.y/max(solar.y,.23))*.00054;
        vec2 drift=vec2(weather.z,0.);
        float shadeMap=texture2D(grain,field+drift).r*.74+texture2D(grain,field*3.1+drift*2.).r*.26;
        float penumbra=smoothstep(.32,.74,shadeMap);
        vec3 tint=mix(vec3(.70,.81,.98),vec3(1.26,1.13,1.015),penumbra);
        color*=mix(vec3(1.),tint,direct*(1.-smoothstep(98.,270.,dist)));
        // The depth buffer has no material IDs: horizontal surfaces also
        // include roofs, decks and handlebars. Leave surface detail to the
        // original mesh UVs. Only illumination may move across the finish.
        // Uniform branch keeps derivatives coherent and avoids reconstructing
        // a screen normal for every pixel of a dry or indoor frame.
        if(weather.w*outdoors>0.){
          vec3 n=cross(dFdx(relative),dFdy(relative));
          n*=inversesqrt(max(dot(n,n),1.e-12));
          float wet=smoothstep(.76,.97,n.y)*outdoors*(1.-smoothstep(10.,36.,dist))*weather.w;
          float glint=pow(max(0.,dot(reflect(view,n),solar)),22.);
          color+=wet*vec3(.20,.29,.42)*(glint+.22);
        }
        color+=vec3(1.,.79,.51)*direct*(.073*pow(facing,9.)+.18*pow(facing,64.))*smoothstep(2.,48.,dist);
        if(z<42.){
          float radius=clamp(z*.009,.035,.125);
          vec2 s=pixel*clamp(focal*radius/z,1.,6.);
          float occ=shade(s*vec2(.34,.08),z,radius*.38)+shade(s*vec2(-.12,.48),z,radius*.50)
             +shade(s*vec2(.59,-.45),z,radius*.76)+shade(s*vec2(.61,.79),z,radius);
          color*=1.-min(.16,occ*.078)*(1.-smoothstep(20.,42.,z));
        }
        float evening=outdoors*(1.-sun);
        if(evening>.01){
          vec3 aura=texture2D(glowMap,st).rgb*.16;
          for(int j=0;j<8;j++){
            float a=float(j)*2.356;
            vec2 v=vec2(cos(a),sin(a))*pixel*(3.+float(j)*1.75);
            aura+=texture2D(glowMap,st+v).rgb*.105;
          }
          // Integrate mist along the visible ray, stopping at the first opaque surface.
          float path=min(dist,155.), mist=0.;
          for(int j=0;j<4;j++){
            vec3 p=eye+view*(path*(float(j)+.5)*.25);
            float fogBank=texture2D(grain,p.xz*.003+drift*.9).r;
            mist+=exp(-max(0.,p.y-eye.y+1.7)*.156)*(.48+.78*fogBank);
          }
          float scatter=(1.-exp(-path*mist*(.00027+weather.w*.00073)))*evening;
          vec3 air=vec3(.118,.108,.122)+min(vec3(.42),aura*1.32);
          color=mix(color,air,scatter)+aura*evening*(.31+.23*weather.w);
          // Cool shadows, golden lights. Preserve neutral whites and skin highlights.
          vec3 grade=mix(vec3(.83,.96,1.02),vec3(1.11,1.02,.91),smoothstep(.036,.52,travelLuma(color)));
          color*=mix(vec3(1.),grade,evening);
        }
        vec3 warmth=vec3(1.08,1.01,.928);
        color*=mix(vec3(1.),warmth,weather.x*sun*max(0.,1.-abs(solar.y)*3.)*(1.-weather.y*.7));
        float edgeFalloff=dot(st-.5,st-.5);
        color*=eyeExposure*(1.04-.42*edgeFalloff);
        float lum=travelLuma(color);
        color=mix(vec3(lum),color,1.075);
        color+=vec3(.015,.010,.002)*smoothstep(.42,1.,lum)*sun;
        gl_FragColor=vec4(max(color,vec3(0.)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);
  quad.frustumCulled=false;surface.add(quad);
  return {
    get samples(){return target.samples;},
    begin(camera,night,outside,sky,weather,clock,vehicle=null,rush=0,exposure=1){
      uniforms.eyeExposure.value=exposure;
      const {width,height}=renderer.domElement;
      if(width!==target.width||height!==target.height){
        target.samples=samples(width,height);
        uniforms.edgeWeight.value=target.samples ? .38 : .84;
        target.setSize(width,height);
        glow.setSize(Math.ceil(width/4),Math.ceil(height/4));
        glowPass.uniforms.stepUV.value.set(1/width,1/height);
      }
      uniforms.pixel.value.set(1/width,1/height);
      uniforms.clip.value.set(camera.near*camera.far/(camera.far-camera.near),camera.far/(camera.far-camera.near));
      uniforms.focal.value=height*.5*camera.projectionMatrix.elements[5];
      const flow=uniforms.travel.value;
      if(vehicle&&rush>.04){
        const m=camera.matrixWorldInverse.elements,vx=vehicle.vx||0,vz=vehicle.vy||0;
        const focal=uniforms.focal.value;
        flow.set((m[0]*vx+m[8]*vz)*focal/width,(m[1]*vx+m[9]*vz)*focal/height,
          m[2]*vx+m[10]*vz).multiplyScalar(rush/66);
      }else flow.set(0,0,0);
      uniforms.sun.value=1-night;
      uniforms.rays.value.setFromMatrix4(camera.matrixWorld);
      uniforms.eye.value.copy(camera.position);
      uniforms.solar.value.copy(sky);
      uniforms.weather.value.set(+outside,weather.cloud,(clock%3600000)/3600000,weather.rain);
      renderer.setRenderTarget(target);
    },
    end(){
      renderer.setRenderTarget(null);
      const reset=renderer.info.autoReset;
      renderer.info.autoReset=false;
      try{
        if(uniforms.weather.value.x*(1-uniforms.sun.value)>.01){
          quad.material=glowPass;renderer.setRenderTarget(glow);
          renderer.render(surface,screen);
          quad.material=material;renderer.setRenderTarget(null);
        }
        renderer.render(surface,screen);
      }finally{quad.material=material;renderer.setRenderTarget(null);renderer.info.autoReset=reset;}
    },
    dispose(){target.dispose();glow.dispose();glowPass.dispose();uniforms.grain.value.dispose();material.dispose();quad.geometry.dispose();}
  };
}
