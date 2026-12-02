import * as T from "three";
import {flightSurface, glideCurrents, recommendedBeach} from "./coast-paragliding.js";

function makeCurrentRibbons(){
  const positions=[],tangents=[],edges=[],flows=[],indices=[];
  const steps=100, radii=[.13,.39,.65,.86];
  for(const [i,current] of glideCurrents.entries()){
    const bottom=Math.max(0,flightSurface(current))+2;
    const rise=Math.max(12,145-bottom);
    for(const [lane,radius] of radii.entries()){
      const seed=i*.683+lane*.387,turns=lane===0?1.44:1.12;
      const direction=Math.sign(current.strength);
      const points=[];
      for(let j=0;j<=steps;j++){
        const u=j/steps,angle=(u*turns+seed)*Math.PI*2*direction;
        const width=current.radius*radius*(.76+.22*Math.sin(u*Math.PI)+.04*Math.sin(angle+seed));
        points.push(new T.Vector3(
          current.x+Math.cos(angle)*width, bottom+u*rise,
          current.z+Math.sin(angle)*width
        ));
      }
      const first=positions.length/3,tangent=new T.Vector3();
      for(let j=0;j<=steps;j++){
        tangent.subVectors(points[Math.min(j+1,steps)],points[Math.max(j-1,0)]).normalize();
        const p=points[j];
        for(const edge of [-1,1]){
          positions.push(p.x,p.y,p.z);tangents.push(tangent.x,tangent.y,tangent.z);
          edges.push(edge);flows.push(j/steps,seed,direction,lane===0?.46:.85);
        }
        const a=first+j*2;
        if(j<steps)indices.push(a,a+1,a+2,a+2,a+1,a+3);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("strandTangent",new T.Float32BufferAttribute(tangents,3));
  geometry.setAttribute("edge",new T.Float32BufferAttribute(edges,1));
  geometry.setAttribute("flow",new T.Float32BufferAttribute(flows,4));
  geometry.setIndex(indices);geometry.computeBoundingSphere();
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{time:{value:0},viewer:{value:new T.Vector2()}},
    vertexShader:`
      attribute vec3 strandTangent;
      attribute vec4 flow;
      attribute float edge;
      uniform vec2 viewer;
      varying vec4 vFlow;
      varying float vEdge, vVisibility;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        vec3 t=mat3(modelViewMatrix)*strandTangent;
        // Screen-facing width survives edge-on views and stays legible on phones.
        vec2 projected=t.xy*max(1.,-mv.z)+mv.xy*t.z;
        vec2 normal=vec2(-projected.y,projected.x)/max(.001,length(projected));
        float width=flow.w*(.34+max(0.,-mv.z)*.0018);
        mv.xy+=normal*width*edge;
        gl_Position=projectionMatrix*mv;
        vEdge=edge; vFlow=flow;
        vVisibility=1.-smoothstep(760.,1250.,distance(viewer,position.xz));
      }`,
    fragmentShader:`
      uniform float time;
      varying vec4 vFlow;
      varying float vEdge, vVisibility;
      void main(){
        float u=vFlow.x;
        float phase=fract(vFlow.z*u*4.1+vFlow.y-time*.29);
        // A fading tail and a small bright head move toward rising or sinking air.
        float tail=smoothstep(.40,.84,phase)*(1.-smoothstep(.88,.96,phase));
        float tip=smoothstep(.78,.88,phase)*(1.-smoothstep(.88,.96,phase));
        float across=abs(vEdge);
        float shape=1.-smoothstep(.16+.55*tail,1.,across);
        float ends=smoothstep(0.,.035,u)*(1.-smoothstep(.93,1.,u));
        float alpha=vVisibility*ends*tail*shape*.86;
        if(alpha<.018)discard;
        vec3 ink=vFlow.z>0.?vec3(.008,.30,.25):vec3(.65,.095,.035);
        vec3 tint=vFlow.z>0.?vec3(.23,.95,.67):vec3(1.,.37,.18);
        vec3 color=mix(ink,tint,(1.-.78*across)*(.72+.28*tip));
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.name="환호공원 상승기류 · 하강기류";mesh.renderOrder=2;return mesh;
}

function beachPennant(){
  const x=recommendedBeach.x-3.4,z=recommendedBeach.z+1.8;
  const positions=[],colors=[],paint=new T.Color();
  function triangle(a,b,c,color){
    paint.setHex(color);
    for(const point of [a,b,c]){positions.push(...point);colors.push(paint.r,paint.g,paint.b);}
  }
  const point=(i,h,r)=>[r*Math.cos(i*Math.PI/3),h,r*Math.sin(i*Math.PI/3)];
  for(let i=0;i<6;i++){
    const a=point(i,-.12,.035),b=point(i+1,-.12,.035),c=point(i+1,2.76,.023),d=point(i,2.76,.023);
    triangle(a,b,c,0x556d73);triangle(c,d,a,0x556d73);
  }
  const upper=[.02,2.73,0],lower=[.02,2.03,0],seam=[.54,2.61,.21],hem=[.54,2.18,.21],tip=[1.28,2.34,.27];
  triangle(upper,lower,seam,0x247fb1);triangle(seam,lower,hem,0x30a3ce);
  triangle(seam,hem,tip,0xffe7aa);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.94}));
  mesh.name="영일대 착륙 지점 깃발";mesh.position.set(x,flightSurface({x,z}),z);return mesh;
}

export function createGlideWind(root){
  const pennant=beachPennant();root.add(pennant);
  let ribbons,epoch;
  return (clock,viewer,flying)=>{
    if(!viewer)return;
    const nearBeach=Math.hypot(viewer.x-pennant.position.x,viewer.z-pennant.position.z)<320;
    pennant.visible=nearBeach;
    if(nearBeach)pennant.rotation.y=-.28+.15*Math.sin(clock*.0018);
    if(!flying){if(ribbons)ribbons.visible=false;return;}
    if(!ribbons){ribbons=makeCurrentRibbons();root.add(ribbons);epoch=clock;}
    ribbons.visible=true;
    ribbons.material.uniforms.time.value=(clock-epoch)/1000;
    ribbons.material.uniforms.viewer.value.set(viewer.x,viewer.z);
  };
}
