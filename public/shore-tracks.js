import * as T from "three";
import {onDock,ground,shore} from "./pohang-layout.js";
import {sandEdge,sandFloor} from "./pohang-beach-profile.js";

// A fixed ring of impressions. Project each quad onto the sand slope once.
// The shader fades washed prints faster, without animating meshes on the CPU.
export function shoreTracks(root){
 const count=36,g=new T.PlaneGeometry(1,1),stamp=new T.InstancedBufferAttribute(new Float32Array(count*2),2);
 g.setAttribute("stamp",stamp);stamp.setUsage(T.DynamicDrawUsage);
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  uniforms:{seconds:{value:0},light:{value:1}},
  vertexShader:`attribute vec2 stamp;uniform float seconds;varying float fade;varying vec2 st;
    void main(){
     st=uv*2.-1.;
     fade=1.-smoothstep(.48,1.,(seconds-stamp.x)*stamp.y);
     gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
  fragmentShader:`varying float fade;varying vec2 st;uniform float light;
    void main(){
      float toe=length((st-vec2(.0,.32))*vec2(1.22,1.77));
      float heel=length((st+vec2(.04,.51))*vec2(1.54,2.82));
      float d=min(toe,heel);
      float edge=smoothstep(.74,1.18,d);
      vec3 sand=mix(vec3(.094,.048,.018),vec3(.94,.72,.46),edge)*light;
      gl_FragColor=vec4(sand,fade*.49*(1.-smoothstep(.89,1.18,d)));
      #include <colorspace_fragment>
    }`
 });
 const mesh=new T.InstancedMesh(g,mat,count);
 mesh.name="모래에 남은 발자국";mesh.count=0;mesh.frustumCulled=false;
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.renderOrder=-10;
 root.add(mesh);
 let next=0,side=1,lastX,lastZ,progress=0,expiry=0;
 const m=new T.Matrix4(),start=performance.now();
 function imprint(x,z,dx,dz,t){
  const y=sandFloor(x,z);
  if(x<sandEdge(z)+.4||x>shore(z)+.6||Math.abs(y-ground({x,z}))>.025||onDock({x,z}))return;
  const sx=(sandFloor(x+.13,z)-sandFloor(x-.13,z))/.26;
  const sz=(sandFloor(x,z+.13)-sandFloor(x,z-.13))/.26;
  if(Math.abs(sx)+Math.abs(sz)>.75)return;
  m.set(-dz*.22,dx*.39,0,x, (sz*dx-sx*dz)*.22,(sx*dx+sz*dz)*.39,1,y+.017,
    dx*.22,dz*.39,0,z, 0,0,0,1);
  mesh.setMatrixAt(next,m);
  const life=y<.08?1.8:12;
  stamp.setXY(next,t,1/life);
  next=(next+1)%count;mesh.count=Math.min(count,mesh.count+1);
  stamp.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
  expiry=Math.max(expiry,t+life);
 }
 return (p,walking,running,night,enabled)=>{
  const t=(performance.now()-start)*.001;
  const dx=p.x-lastX,dz=p.z-lastZ,len=Math.hypot(dx,dz);
  lastX=p.x;lastZ=p.z;
  if(enabled&&walking&&len>0&&len<1.5&&p.z>=-937&&p.z<=300){
   const stride=running?.88:.53;
   progress+=len;
   if(progress>=stride){
    progress%=stride;
    const x=dx/len,z=dz/len;
    imprint(p.x-z*side*.105-x*progress,p.z+x*side*.105-z*progress,x,z,t);
    side=-side;
   }
  }else if(!walking||len>=1.5)progress=0;
  mesh.visible=enabled&&t<expiry;
  if(mesh.visible){mat.uniforms.seconds.value=t;mat.uniforms.light.value=1-night*.84;}
 };
}
