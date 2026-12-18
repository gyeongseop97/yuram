import * as T from "three";
import {swimStroke,swimSeed,breaststroke} from "./beach-swimming.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {chute,parkAngle,poolSurface} from "./daegu-pools.js";
import {localDaegu} from "./region-coordinates.js";

const facePoint=new T.Vector3();
export function poseSwimmer(player,model,clock){
  const r=player.daeguRide;
  if(r?.kind!=="pool"){
    if(model.duryuBath){
      model.body.rotation.x=0;model.body.position.z=0;
      model.duryuBath=false;model.swimStroke=null;
    }
    return;
  }
  model.duryuBath=true;
  if(model.plushBack)model.plushBack.visible=false;
  if(model.umbrella)model.umbrella.visible=false;
  model.shadow.visible=false;
  if(r.slide){
    model.body.rotation.x=-.13;model.body.position.z=0;
    for(const arm of model.arms)arm.upper.rotation.x=-.71;
    for(const leg of model.legs){leg.upper.rotation.x=-1.28;leg.lower.rotation.x=.12;}
    if(model.label)model.label.position.y=1.61;
    return;
  }
  const moving=Math.hypot(player.vx||0,player.vy||0)>.08;
  const stroke=swimStroke(clock/1000,moving,swimSeed(player),player.running,model.swimStroke);
  model.swimStroke=stroke;breaststroke(model,stroke);
  model.face.getWorldPosition(facePoint);
  const splash=Math.max(0,1-(clock-r.splash)/740);
  model.group.position.y+=r.h+(stroke.idle?.25:.16+.125*stroke.breath)-facePoint.y-.08*splash;
  if(model.label)model.label.position.y=r.h+.94-model.group.position.y;
}
function surface(){
  const material=new T.ShaderMaterial({
    uniforms:{seconds:{value:0},dusk:{value:0}},
    vertexShader:`
    varying vec2 pool;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      pool=p.xz;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
    fragmentShader:`
    varying vec2 pool;
    uniform float seconds,dusk;
    void main(){
      vec2 p=pool*2.9;
      float s=seconds;
      float w=sin(p.x*.86+sin(p.y*.93+s*.7)+s)+sin(p.y*.8+sin(p.x-s*.66)-s*.77);
      float glint=smoothstep(1.63,1.99,w+.12*sin(4.*(p.x+p.y)+s*1.4));
      float net=pow(max(0.,1.-abs(w)),8.);
      vec3 color=mix(vec3(.019,.31,.47),vec3(.07,.76,.8),.39+.16*w);
      color+=vec3(.12,.21,.21)*net+vec3(.84,.89,.91)*glint*.48;
      gl_FragColor=vec4(color*(1.-dusk*.72),.70);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,transparent:true,depthWrite:false,side:T.DoubleSide
  });
  return material;
}
function channel(group,side){
  const vertex=[],index=[],colors=[];
  const rim=new T.Color(side===1?0xff9f22:0x1384d1),foam=new T.Color(0xc9f6ff);
  for(let i=0;i<=90;i++){
    const t=i/90,p=chute(t,side),q=chute(t+.0001,side);
    const a=Math.atan2(q.v-p.v,q.u-p.u),c=Math.cos(a),s=Math.sin(a);
    for(let j=0;j<=12;j++){
      const phi=Math.PI*(j/12-.5),d=.89*Math.sin(phi);
      vertex.push(p.u-d*s,p.h+.89*(1-Math.cos(phi)),p.v+d*c);
      const color=j===0||j===12||j===6?foam:rim;
      colors.push(color.r,color.g,color.b);
      if(i&&j){const k=i*13+j;index.push(k-14,k-13,k,k-14,k,k-1);}
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(vertex,3));
  geo.setAttribute("color",new T.Float32BufferAttribute(colors,3));geo.setIndex(index);geo.computeVertexNormals();
  const slide=new T.Mesh(geo,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.25}));
  group.add(slide);
}
function install(parent){
  const group=new T.Group();group.name="두류 워터파크";
  const ground=surfaceAt(-2998,2488);
  group.rotation.y=parkAngle;group.position.set(-2998,ground,2488);parent.add(group);
  const water=surface();
  const rect=new T.Mesh(new T.PlaneGeometry(52,36).rotateX(-Math.PI/2),water);
  rect.position.set(33,poolSurface,0);group.add(rect);
  const disk=new T.Mesh(new T.CircleGeometry(1,84).rotateX(-Math.PI/2).scale(24,1,25),water);
  disk.position.set(-30,poolSurface,0);group.add(disk);
  const edge=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({color:0xe2f1e4}),88);
  const pose=new T.Object3D();let count=0;
  function curb(x,z,w,d,a=0){
    pose.position.set(x,.228,z);pose.scale.set(w,.463,d);pose.rotation.y=a;pose.updateMatrix();
    edge.setMatrixAt(count++,pose.matrix);
  }
  for(const s of [-1,1]){
    curb(33,18.14*s,52.5,.33);curb(33+s*26.12,0,.31,36.1);channel(group,s);
  }
  for(let j=0;j<84;j++){
    const a=j*2*Math.PI/84;
    curb(-30+24.12*Math.cos(a),25.12*Math.sin(a),.34,1.94,-a);
  }
  group.add(edge);
  const ripple=new T.RingGeometry(.94,1,48).rotateX(-Math.PI/2);
  const rings=new T.InstancedMesh(ripple,new T.MeshBasicMaterial({color:0xe1ffff,transparent:true,opacity:.39,depthWrite:false}),48);
  const beads=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xe5ffff}),144);
  for(const mesh of [rings,beads]){mesh.frustumCulled=false;mesh.renderOrder=3;parent.add(mesh);}
  return (state,night,near)=>{
    group.visible=near;beads.visible=rings.visible=false;
    if(!near)return;
    water.uniforms.seconds.value=(state.clock%3600000)*.001;
    water.uniforms.dusk.value=night;
    let n=0,b=0;
    for(const p of [state.me,...state.peers]){
      const ride=p.daeguRide;
      if(ride?.kind!=="pool"||ride.slide||n>=48)continue;
      const {x,z}=localDaegu(p),age=(state.clock-ride.splash)/1000;
      const vx=p.vx||0,vz=p.vy||0,moving=Math.hypot(vx,vz)>.1;
      for(let i=0;i<3;i++){
        const t=((state.clock*.001*(moving?1.05:.56)+i/3)%1),radius=.27+t*.73;
        pose.position.set(x-vx*t*.72,ride.h+.023,z-vz*t*.72);
        pose.scale.set(radius,1,radius);pose.rotation.y=0;pose.updateMatrix();
        rings.setMatrixAt(n++,pose.matrix);
      }
      if(age<1.2||moving)for(let i=0;i<9&&b<144;i++){
        const a=i*2.4,t=age<1.2?age:((state.clock*.002+i*.17)%1)*.45;
        const size=age<1.2?.037:.018,h=t*((age<1.2?2.75:1.27)+i%3*.18)-4.8*t*t;
        if(h<=0)continue;
        pose.position.set(x+Math.sin(a)*(.32+t)-vx*t*.32,ride.h+h,z+Math.cos(a)*(.32+t)-vz*t*.32);
        pose.scale.set(size,size*1.52,size);pose.updateMatrix();beads.setMatrixAt(b++,pose.matrix);
      }
    }
    rings.visible=n>0;beads.visible=b>0;rings.count=n;beads.count=b;
    if(n)rings.instanceMatrix.needsUpdate=true;
    if(b)beads.instanceMatrix.needsUpdate=true;
  };
}
export function createWaterPark(parent){
  let update;
  return (state,camera,night)=>{
    const near=(camera.position.x+2998)**2+(camera.position.z-2488)**2<365**2;
    if(near)update??=install(parent);
    update?.(state,night,near);
  };
}
