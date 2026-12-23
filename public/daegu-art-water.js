import * as T from "three";
import {bridgeRails,dividerSections} from "./daegu-dividers.js";
import {registerRail} from "./daegu-obstacles.js";
import {westBridges} from "./daegu-west-bridge-scene.js";
import {jetWater,jetTube,tickWater} from "./water-shader.js";
import {SIZE,surfaceAt} from "./daegu-art-grid.js";
import {lakeSurface} from "./daegu-grade.js";
import {lake,moorings,rookery} from "./daegu-water.js";
import {distantCrown} from "./lowpoly-trees.js";
const black=0x263b43,slate=0x77817e,verdigris=0x668f89;

function rail(k,a,b,lakeside=false){
  const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/2.52));
  let prev=null;
  for(let i=0;i<=n;i++){
    const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n,y=surfaceAt(x,z);
    if(i<n){
      k.close.column(x,y+.477,z,.086,.994,.086,lakeside?verdigris:black);
      if(lakeside)k.close.column(x,y+.98,z,.123,.083,.123,verdigris);
    }
    if(prev){
      registerRail(prev.x,prev.z,prev.y,x,z,y,.063,.995);
      const bars=lakeside?[[.116,.026,verdigris],[.384,.022,verdigris],[.65,.022,verdigris],[.92,.034,verdigris]]:
        [[.043,.066,slate],[.43,.019,black],[.93,.058,black]];
      for(const [h,r,c] of bars){
        k.close.beam({...prev,y:prev.y+h},{x,z,y:y+h},r,c);
      }
    }
    prev={x,y,z};
  }
}

function islandSection(k,{a,b,x,z,width,kind}){
  const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
  const f=k.frame(x,z,Math.atan2(dx,dz));
  f.mass(0,.016,0,width,.34,len+.035,0xb5b6af);
  // Solid median segments share the exact ends of the visible divider.
  // A bus platform is an accessible surface, including the crossing.
  if(kind==="bridge"||kind==="garden"){
    const radius=kind==="bridge"?width*.37:Math.max(.05,width*.5-.12);
    registerRail(a.x,a.z,f.base,b.x,b.z,f.base,radius,kind==="bridge"?.767:.60);
  }
  if(kind==="bridge"){
    f.mass(0,.427,0,width*.65,.493,len+.037,0x999f9f);
    f.box(0,.719,0,width*.74,.095,len+.039,slate);
    for(const s of [-1,1])f.box(s*width*.334,.565,0,.022,.075,.16,0xf4b440);
  }else if(kind==="garden"){
    f.mass(0,.241,0,width-.24,.157,len+.041,0x65824b);
    f.mass(0,.443,0,width-.53,.313,len+.028,Math.floor(z/11)%2?0x486b37:0x4d743f);
  }else if(width>1.21){
    // Dongdaegu's platforms flank the central pair of bus lanes. Keep
    // the pedestrian crossing between them completely open.
    f.box(width/2-.28,.199,0,.24,.027,len,0xe6b742);
    const stop=dz>0?-1086:-1155;
    if(Math.floor((a.z+1108)/28)!==Math.floor((b.z+1108)/28)&&Math.abs(z-stop)>6){
      f.mass(0,3.88,0,.137,7.42,.137,slate);
      f.mass(0,.58,0,.27,.82,.27,black);
      f.box(0,7.624,0,3.88,.119,.14,slate);
      for(const side of [-1,1]){
        f.box(1.94*side,7.616,0,.77,.172,.34,black);
        f.lamp(1.94*side,7.525,0,.69,.065,.31,0xfff0cb);
      }
    }
    if((a.z>stop)===(b.z>stop)||width<2.45)return;
    for(const v of [-2.86,0,2.86])f.mass(-.92,1.61,v,.104,2.94,.12,slate);
    f.mass(-.072,3.014,0,2.19,.17,6.64,0x567e93);
    f.box(-.54,.642,0,.52,.127,4.82,0x8c6846);
    for(const v of [-2.04,2.04])f.box(-.54,.397,v,.122,.443,.137,slate);
    f.mass(1,2.872,0,.12,.469,6.59,0x195c89);
    f.sign(1.076,2.87,0,6.41,.46,"동대구역","Dongdaegu Station",9,Math.PI/2);
    f.lamp(.63,2.907,0,.112,.057,5.85,0xe2f6ff);
  }
}

export function shores(k,tile,dock){
  if(Math.abs(tile.x-dock.x)<SIZE*.5&&Math.abs(tile.z-dock.z)<SIZE*.5){
    const f=k.frame(dock.x,dock.z+4.59,-.064,lakeSurface+.13);
    // A split floating boarding pontoon flanks the open launch channel.
    for(const side of [-1,1]){
      const span=side<0?4.87:3.02;
      for(let j=0;j<span/.29;j++)f.box(side*2.38,-.046,j*.29,1.32,.119,.276,j%3?0xa17b59:0x946444);
      for(const z of [.19,span-.41]){
        f.pole(side*2.88,.208,z,.097,.816,black);
        f.lamp(side*2.88,.642,z,.186,.12,.186,0xffdfa2);
      }
      f.mass(side*2.38,-.136,span*.5,1.24,.167,span,black);
    }
    for(const b of moorings){
      const m=k.frame(b.x,b.z-1.69,b.x>dock.x?-.065:-.024,lakeSurface);
      m.mass(0,.031,-.341,2.47,.183,.78,0x87573a);
      m.pole(.98,.077,0,.063,.557,black);
      m.beam([.98,.25,0],[.737,.42,1.16],.015,0xdac688);
    }
  }
  for(const segment of tile.bridges)bridgeRails(segment,(a,b)=>rail(k,a,b));
  dividerSections(tile,section=>islandSection(k,section));
  for(const p of tile.parks){
    // Only Suseong has this railing and fixed water datum. Seongdang has its own footbridges.
    if(p!==lake)continue;
    const pts=p.points;
    for(let i=0;i<pts.length;i++){
      const a=pts[i],b=pts[(i+1)%pts.length],dx=b.x-a.x,dz=b.z-a.z;
      const len=Math.hypot(dx,dz);
      if(len<.4)continue;
      const n=Math.ceil(len/9);
      for(let j=0;j<n;j++){
        const x=a.x+dx*(j+.5)/n,z=a.z+dz*(j+.5)/n;
        if(Math.abs(tile.x-x)>SIZE*.5||Math.abs(tile.z-z)>SIZE*.5)continue;
        const s=p.has?.(x+dz/len,z-dx/len)?-1:1;
        const u=x+s*.28*dz/len,v=z-s*.28*dx/len;
        k.frame(x,z,Math.atan2(-dz,dx),lakeSurface).mass(0,-.143,0,len/n+.045,.51,.227,0x756356);
        if(Math.abs(x-dock.x)<5.2&&Math.abs(z-dock.z)<12)continue;
        rail(k,{x:u-.5*dx/n,z:v-.5*dz/n},{x:u+.5*dx/n,z:v+.5*dz/n},true);
        if(j===0&&i%3===0&&z>dock.z+30){
          const f=k.frame(u,v);
          f.pole(0,.641,0,.064,1.269,black);
          f.lamp(0,1.314,0,.188,.153,.188,0xffd89b);
        }
      }
    }
  }
}

// Keep the small wooded island visible even when viewed from the opposite
// bank, beyond the streaming radius of the nearby shoreline furniture.
function island(root){
  const {x,z,rx,rz}=rookery;
  const group=new T.Group();group.position.set(x,lakeSurface,z);root.add(group);
  const dirt=new T.Mesh(new T.CylinderGeometry(.85,1.04,1.67,19),new T.MeshLambertMaterial({color:0x786848,flatShading:true}));
  dirt.position.y=.39;dirt.scale.set(rx,1,rz);group.add(dirt);
  const tree=new T.InstancedMesh(distantCrown(T),new T.MeshLambertMaterial({vertexColors:true,flatShading:true}),58);
  const o=new T.Object3D(),color=new T.Color();
  for(let i=0;i<tree.count;i++){
    const d=Math.sqrt((i+.5)/tree.count)*.822,a=i*2.39996,r=2.75+(i*13%9)*.224;
    o.position.set(Math.sin(a)*rx*d,1.1+r*.25,Math.cos(a)*rz*d);
    o.scale.set(r,r*(1.89-d+.36*Math.sin(i)),r);o.rotation.y=a;
    o.updateMatrix();tree.setMatrixAt(i,o.matrix);
    tree.setColorAt(i,color.setHSL(.207+.104*Math.cos(i)**2,.39,.141+.111*Math.sin(i*4)**2));
  }
  group.add(tree);
}

// Oscillating banks of arcing jets share one tube and one dynamic instance buffer.
function fountain(root,p,material){
  const count=36;
  const tube=jetTube(T,(t,v)=>v.set(0,16*t*(1-t),3*t),{from:.095,to:.174,segments:20,sides:5});
  const fan=new T.InstancedMesh(tube,material,count),q=new T.Object3D();
  fan.position.set(p.x,lakeSurface+.006,p.z+7);
  fan.boundingSphere=new T.Sphere(new T.Vector3(0,6,0),32);
  fan.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(fan);
  return (t,eye,quality)=>{
    const d=(eye.x-p.x)**2+(eye.z-p.z)**2;
    fan.visible=d<(quality==="low"?276:544)**2;
    if(!fan.visible)return;
    for(let i=0;i<count;i++){
      const inner=i>=24,a=2*Math.PI*i/(inner?12:24),r=inner?3:14;
      const h=inner?12+7*Math.cos(t*1.27):6.2+3.4*Math.sin(t*1.31+3*a);
      q.position.set(Math.sin(a)*r,0,Math.cos(a)*r*.57);
      q.rotation.y=a+(inner?.13*Math.sin(t):.32*Math.cos(t*.8));
      q.scale.set(1,h/4,(inner?1.55:3.75)/3);
      q.updateMatrix();fan.setMatrixAt(i,q.matrix);
    }
    fan.instanceMatrix.needsUpdate=true;
  };
}

// A single additive draw for distant restaurant lights. Each reflected
// strip runs from its bank toward the viewer, on the water plane. Opaque
// banks, the wooded island and boats occlude the reflections normally.
function reflections(root,p){
  const v=[],uv=[],rgb=[],idx=[],color=new T.Color();
  for(let i=0;i<p.points.length;i++){
    const a=p.points[i],b=p.points[(i+1)%p.points.length];
    const n=Math.floor(Math.hypot(b.x-a.x,b.z-a.z)/13);
    for(let j=0;j<n;j++){
      const x=a.x+(b.x-a.x)*(j+.5)/n,z=a.z+(b.z-a.z)*(j+.5)/n;
      if(x<1830||z<4510)continue;
      const start=v.length/3;
      color.setHex([0xffcb75,0xfff3df,0x89c9ff,0xff916b,0xfffea5,0xfb9bcf][(i+j)%6]);
      for(const [u,w] of [[-1,0],[1,0],[1,1],[-1,1]]){
        v.push(x,lakeSurface+.009,z);uv.push(u,w);rgb.push(color.r,color.g,color.b);
      }
      idx.push(start,start+1,start+2,start,start+2,start+3);
    }
  }
  const geo=new T.BufferGeometry();
  for(const [name,data,size] of [["position",v,3],["uv",uv,2],["ink",rgb,3]])
    geo.setAttribute(name,new T.Float32BufferAttribute(data,size));
  geo.setIndex(idx);
  const mat=new T.ShaderMaterial({
    uniforms:{seconds:{value:0},night:{value:0}},
    depthWrite:false,transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`attribute vec3 ink;
      varying vec3 hue;
      varying vec2 st;
      varying float seed;
      void main(){
        vec3 pos=position;
        vec2 sight=cameraPosition.xz-pos.xz;
        float d=length(sight);
        vec2 axis=sight/max(.1,d);
        seed=fract(pos.x*.43+pos.z*.317);
        pos.xz+=axis*uv.y*min(d*.58,31.+seed*63.)+vec2(-axis.y,axis.x)*uv.x*(1.5+uv.y*3.);
        st=uv;
        hue=ink*smoothstep(10.,62.,d);
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`uniform float seconds,night;
      varying vec3 hue;
      varying vec2 st;
      varying float seed;
      void main(){
        float t=st.y+seed;
        float wave=sin(t*115.+seconds*1.1)*sin(t*173.-seconds*.88);
        float mask=1.-smoothstep(.03,.88,abs(st.x+wave*.29));
        float ripple=.52+.26*sin(t*251.+seconds*2.)+.2*wave;
        gl_FragColor=vec4(hue,night*mask*ripple*pow(1.-st.y,1.45)*.67);
      }`
  });
  const strip=new T.Mesh(geo,mat);root.add(strip);
  return (time,night,eye,quality)=>{
    strip.visible=night>.04&&quality!=="low"&&Math.abs(eye.x-p.x)<655&&Math.abs(eye.z-p.z)<452;
    mat.uniforms.seconds.value=time;mat.uniforms.night.value=night;
  };
}

export function waterside(root,{parks}){
  const decks=westBridges(root);
  island(root);
  const jets=jetWater(T),materials=[jets];
  const animate=parks.filter(p=>p===lake).map(p=>fountain(root,p,jets));
  const glow=reflections(root,lake);
  return (seconds,night,camera,quality)=>{
    decks(camera.position,seconds,night,quality);
    tickWater(materials,seconds,night);
    glow(seconds,night,camera.position,quality);
    for(const fn of animate)fn(seconds,camera.position,quality);
  };
}
