import * as T from "three";
import {waterLight} from "./water-shader.js";
import {buildHumps} from "./daegu-car-road.js";
import {drivingHeight,onOverpass} from "./daegu-car-motion.js";
import {daeguWalkable} from "./daegu-layout.js";

// A single ground-following headlight footprint. Avoid adding a spot light
// per vehicle (which changes the shader permutation of every city material).
function makeBeam(parent){
  const g=new T.BufferGeometry(),positions=[],rgb=[],indices=[],columns=24,rows=20,vertex=new T.Vector3();
  for(let i=0;i<=rows;i++)for(let j=0;j<=columns;j++){
    const t=i/rows,u=j/columns*2-1,n=i*(columns+1)+j;
    const edge=Math.min(1,4*t+.22)*(1-t*t);
    const v=edge*Math.cos(Math.PI*.5*u)**2*(.68+.32*Math.sin(u*Math.PI*2)**2);
    positions.push(0,0,0);rgb.push(v*.82,v*.93,v);
    if(i&&j)indices.push(n-columns-2,n-columns-1,n,n-columns-2,n,n-1);
  }
  const p=new T.Float32BufferAttribute(positions,3);
  p.setUsage(T.DynamicDrawUsage);g.setAttribute("position",p);
  g.setAttribute("color",new T.Float32BufferAttribute(rgb,3));g.setIndex(indices);
  const mat=new T.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,
    side:T.DoubleSide,blending:T.AdditiveBlending,toneMapped:false});
  mat.forceSinglePass=true;
  const mesh=new T.Mesh(g,mat);mesh.name="상향등";mesh.frustumCulled=false;parent.add(mesh);
  // Both shafts share one draw. Integrate a soft elliptical cross section
  // through the illuminated mist. The opaque scene and the sampled road
  // clearance bound the visible length of each shaft.
  const sky=waterLight(T);
  const cone=new T.CylinderGeometry(1,.09,1,16,1,true);
  cone.translate(0,.5,0);cone.rotateX(Math.PI*.5);
  const fog=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.BackSide,
    blending:T.AdditiveBlending,uniforms:{density:{value:0}},
    vertexShader:`varying float depth,edge;
      void main(){
        vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
        vec3 n=normalize(normalMatrix*(mat3(instanceMatrix)*vec3(normal.xy,0.)));
        edge=abs(dot(n,normalize(p.xyz)));depth=position.z;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying float depth,edge;
      uniform float density;
      void main(){
        float mist=density*smoothstep(0.,.052,depth)*pow(max(0.,1.-depth),2.)*smoothstep(0.,.51,edge);
        gl_FragColor=vec4(.72,.85,1.,mist);
      }`});
  const shafts=new T.InstancedMesh(cone,fog,2),lamp=new T.Object3D();
  shafts.frustumCulled=false;mesh.add(shafts);
  let last=-Infinity,angle=0,previousHigh;
  function aim(car,time,night,high){
    const group=car.group,origin=group.position;
    if(previousHigh===high&&time>=last&&time-last<54&&Math.abs(car.heading-angle)<1.4&&vertex.distanceToSquared(origin)<.36)return;
    angle=car.heading;vertex.copy(origin);last=time;
    const a=angle*Math.PI/180,s=Math.sin(a),c=Math.cos(a);
    mat.opacity=(.13+night*.46)*(high?1:.66);
    let range=high?34:18,height=car.ground;
    for(let r=2;r<range;r+=1.5){
      const x=origin.x+r*s,z=origin.z-r*c,h=drivingHeight(x,z,height);
      if(Math.abs(h-height)>=1){range=Math.max(1.98,r-1.5);break;}
      if(!onOverpass(x,z,h)&&!daeguWalkable({x,z})){range=r;break;}
      height=h;
    }
    previousHigh=high;
    shafts.visible=sky.surfaceTier.value>1.5&&night>.14&&range>3;
    if(shafts.visible){
      fog.uniforms.density=(.046+.19*sky.breeze.value.w)*night*(high?1:.74);
      const length=Math.min(range-1.98,high?22:13);
      for(let i=0;i<2;i++){
        const side=(i-.5)*1.38;
        lamp.position.set(origin.x+s*1.98+c*side,car.ground+.68,origin.z-c*1.98+s*side);
        lamp.rotation.set((car.ground-height)/range+.022,Math.PI-a,0,"YXZ");
        lamp.scale.set(length*.17,length*.068,length);lamp.updateMatrix();
        shafts.setMatrixAt(i,lamp.matrix);
      }
      shafts.instanceMatrix.needsUpdate=true;
    }
    // Sweep from the beam centre outwards. Clip the fan to the edge of
    // the viaduct instead of projecting a bright wall down to the street.
    height=car.ground;
    for(let i=0;i<=rows;i++){
      const d=1.98+(range-1.98)*i/rows,step=(1.1+d*.175)*2/columns;
      const x=origin.x+s*d,z=origin.z-c*d,mid=i*(columns+1)+columns/2;
      height=drivingHeight(x,z,height);
      p.setXYZ(mid,x,height+.105,z);
      for(const sign of [-1,1]){
        let u=0,h=height,clipped=false;
        for(let j=1;j<=columns/2;j++){
          if(!clipped){
            const v=j*sign*step,y=drivingHeight(x+c*v,z+s*v,height);
            if(Math.abs(y-height)>=1)clipped=true;
            else{u=v;h=y;}
          }
          p.setXYZ(mid+sign*j,x+c*u,h+.105,z+s*u);
        }
      }
    }
    p.needsUpdate=true;
  }
  return {mesh,aim};
}
function makeSpray(parent){
  const count=220,p=new T.BufferAttribute(new Float32Array(count*3),3),g=new T.BufferGeometry();
  g.setAttribute("position",p);p.setUsage(T.DynamicDrawUsage);
  const mesh=new T.Points(g,new T.PointsMaterial({color:0xcdf9ff,transparent:true,size:.074,depthWrite:false}));
  mesh.name="세차 물보라";mesh.frustumCulled=false;parent.add(mesh);
  function spray(car,age){
    mesh.position.copy(car.group.position);mesh.quaternion.copy(car.group.quaternion);
    mesh.material.opacity=.8*Math.min(1,age/200,(3500-age)/400);
    const jet=1.94*Math.cos(age*.00275);
    for(let i=0;i<count;i++){
      const t=(i*.618+age*.0017)%1,side=i%2?1:-1;
      p.setXYZ(i,side*(1.3-t*(.95+Math.sin(i*42)*.57)),1.93+.37*Math.sin(t*3)-1.98*t*t,jet+t*.58*Math.sin(i));
    }
    p.needsUpdate=true;
  }
  return {mesh,spray};
}
export function carEffects(parent){
  const humps=buildHumps(T,parent);
  let beam,used=0;
  const sprays=[];
  return {
    begin(eye){
      humps(eye);used=0;
      if(beam)beam.mesh.visible=false;
      for(const s of sprays)s.mesh.visible=false;
    },
    show(car,ride,time,night,local){
      if(local&&ride&&(ride.controls&4||ride.lamps===1||!ride.lamps&&night>.3)){
        beam??=makeBeam(parent);beam.mesh.visible=true;beam.aim(car,time,night,ride.controls&4);
      }
      const age=time-ride?.washAt;
      if(age>=0&&age<3500&&used<3){
        const s=sprays[used++]??=makeSpray(parent);
        s.mesh.visible=true;s.spray(car,age);
      }
    }
  };
}
