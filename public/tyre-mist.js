import * as T from "three";

// All wheels share one point buffer. Reconstruct each droplet in world
// metres from its release age so frames can be skipped without a backlog.
export function tyreMist(parent){
 const max=512,coords=new Float32Array(max*3),sizes=new Float32Array(max);
 const geometry=new T.BufferGeometry(),position=new T.BufferAttribute(coords,3),size=new T.BufferAttribute(sizes,1);
 geometry.setAttribute("position",position);geometry.setAttribute("drop",size);
 position.setUsage(T.DynamicDrawUsage);size.setUsage(T.DynamicDrawUsage);
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{light:{value:1}},
   vertexShader:`attribute float drop;varying float alpha;
     void main(){vec4 v=modelViewMatrix*vec4(position,1.);
     gl_Position=projectionMatrix*v;gl_PointSize=clamp(135.*drop/max(.16,-v.z),1.,54.);alpha=drop;}`,
   fragmentShader:`varying float alpha;uniform float light;
     void main(){float d=length(gl_PointCoord-.5);float a=(1.-smoothstep(.025,.49,d))*.46*alpha;
     gl_FragColor=vec4(vec3(.72,.85,.94)*light,a);
     #include <colorspace_fragment>
     }`});
 const points=new T.Points(geometry,material);
 points.frustumCulled=false;points.name="타이어 물보라";points.visible=false;parent.add(points);
 let count=0,clock,rain,eye,budget;
 function begin(t,amount,camera,quality,night){
   clock=t;rain=amount;count=0;eye=camera.position;
   budget=quality==="low"?64:quality==="medium"?180:max;
   material.uniforms.light.value=1-.66*night;
 }
 function add(x,y,z,yaw,speed,width,length){
   if(rain<.08||speed<4||count>=budget||(eye.x-x)**2+(eye.z-z)**2>44**2)return;
   const a=yaw*Math.PI/180,s=Math.sin(a),c=Math.cos(a);
   const f=Math.min(1,(speed-3)/19),n=Math.ceil((budget===max?36:14)*f*rain);
   for(let i=0;i<n&&count<budget;i++)for(const side of [-1,1]){
     if(count>=budget)return;
     const age=(clock*.0026+i*.61803+side*.124+1)%1;
     const u=side*(width*.395+age*(.27+.54*f)*(.7+.29*Math.sin(i*14)));
     const d=length*.31+age*Math.min(5.3,speed*.21);
     position.setXYZ(count,x+u*c-d*s,y+.085+age*(1-age)*f*(1.6+.87*Math.sin(i*3)),z+u*s+d*c);
     sizes[count++]=(.39+f*.67)*(1-age)*Math.min(1,rain*2);
   }
 }
 function finish(){
   points.visible=count>0;
   if(!count)return;
   geometry.setDrawRange(0,count);
   position.needsUpdate=size.needsUpdate=true;
 }
 return {begin,add,finish};
}