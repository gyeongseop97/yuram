import * as T from "three";

// One small, linear atlas for all four cities, their seas, lakes and puddles.
// Encoded channels are measurements, not display colours (scripts/bake-clouds.mjs).
let panorama;
export function cloudMap(){
  if(panorama)return panorama;
  panorama=new T.TextureLoader().load(new URL("./sky-banks.png",import.meta.url).href);
  panorama.wrapS=T.RepeatWrapping;
  panorama.colorSpace=T.NoColorSpace;
  return panorama;
}

export const cloudLighting=`
  uniform vec3 skyWeather; // overcast, fog, night
  vec4 bankLight(vec3 bank,float h,float sunward,float dusk){
    float overcast=skyWeather.x;
    float visibility=smoothstep(.008,.108,h)*(1.-smoothstep(.57,.77,h))*(1.-skyWeather.y);
    float veil=smoothstep(.39,.93,bank.b);
    float silver=bank.g*(.86+.14*sunward);
    float gilded=dusk*(.5+.5*sunward);
    vec3 base=mix(vec3(.225,.355,.575),vec3(.235,.14,.30),gilded);
    vec3 top=mix(vec3(1.36,1.39,1.42),vec3(1.83,.69,.28),gilded);
    vec3 lit=mix(base,top,silver);
    lit=mix(lit,vec3(.16,.215,.29)+vec3(.41,.44,.46)*silver,overcast*overcast);
    lit=mix(lit,vec3(.014,.025,.052)*(.45+silver),skyWeather.z);
    float layer=veil*(.27+.47*overcast);
    float cover=visibility*(layer+bank.r*(.93-layer));
    return vec4(lit,cover);
  }
`;
export const cloudShader=`
  ${cloudLighting}
  uniform sampler2D cloudMap;
  vec3 daylightSky(vec3 d,vec3 low,vec3 high,vec3 source,vec3 blush,vec3 state,bool detail,bool disk){
    float h=max(0.,d.y);
    float facing=clamp(dot(source,d),0.,1.);
    float dusk=state.x,clear=state.z;
    float lowAir=1.-smoothstep(0.,.35,h);
    float sunward=facing*facing;
    float band=dusk*lowAir*(.29+.71*sunward);
    vec3 color=mix(low,high,smoothstep(-.055,.50,h));
    color=mix(color,blush,band*.79);
    color+=vec3(1.,.76,.42)*sunward*sunward*lowAir*clear*(.12+.39*dusk);
    float cover=0.;
    // Take gradients before the horizon branch so neighbouring pixels at
    // the cut-off and longitude seam always agree on the mip level.
    vec3 dx=dFdx(d),dy=dFdy(d);
    if(detail&&d.y>.0&&h<.77){
      vec2 uv=vec2(atan(d.z,d.x)*.15915494+state.y,h/.77);
      vec3 bank=textureGrad(cloudMap,uv,vec2(length(dx.xz)*.16,dx.y/.77),
        vec2(length(dy.xz)*.16,dy.y/.77)).rgb;
      vec4 layer=bankLight(bank,h,sunward,dusk);
      cover=layer.a;
      color=mix(color,layer.rgb,cover);
    }
    // Only the sky draws a disk. Water shaders already evaluate their own specular lobes.
    if(disk&&facing>.94){
      float core=smoothstep(.99992,.999975,facing);
      float halo=.0016*smoothstep(.94,.984,facing)/(1.0016-facing);
      float energy=clear*(1.-.91*cover)*smoothstep(-.025,.02,source.y);
      color+=mix(vec3(1.,.94,.81),vec3(1.,.57,.22),dusk)*energy*(core*4.+halo);
    }
    return color;
  }
`;
