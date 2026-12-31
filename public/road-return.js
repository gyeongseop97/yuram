import * as T from "three";

// Use the renderer's spot term AFTER the projected cutoff and shadow test.
// Microfacets in aggregate catch light even at grazing incidence. Glass
// beads in the lane paint return more toward a viewer near the source.
const chunk=T.ShaderChunk.lights_fragment_begin;
const from=chunk.indexOf("getSpotLightInfo("),end=chunk.indexOf("RE_Direct(",from);
export function roadReturn(shader,paint=false){
  if(from<0||end<0)return;
  const scatter=`
    #if NUM_SPOT_LIGHT_MAPS > 0
    {
      float back=clamp(dot(directLight.direction,geometryViewDir),0.,1.);
      float reach=1.-smoothstep(.06,.37,abs(dot(geometryNormal,directLight.direction)));
      float gain=${paint?".11+.26*back*back*back*back":".041+.115*back*back+.039*film"};
      reflectedLight.directDiffuse+=material.diffuseColor*directLight.color*(reach*gain);
    }
    #endif
  `;
  shader.fragmentShader=shader.fragmentShader.replace("#include <lights_fragment_begin>",chunk.slice(0,end)+scatter+chunk.slice(end));
}
