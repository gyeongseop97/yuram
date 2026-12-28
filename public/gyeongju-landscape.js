import * as T from "three";
import {randomSeed} from "./gyeongju-mesh.js";

// The old town hills started past the camera's far plane. Draw three overlapping
// ridges in one pass, behind the district, without extending the depth range.
export function mountainHorizon(root){
 const rng=randomSeed(821),positions=[],colors=[],indices=[];
 const count=320;
 for(let band=0;band<3;band++){
  const phase=rng()*5,radius=1130-band*80;
  const top=new T.Color([0x9dbdd3,0x7ca2b6,0x648c96][band]);
  const foot=new T.Color([0xd1e1ed,0xc0d6dd,0xadc6bb][band]);
  const start=positions.length/3;
  for(let i=0;i<count;i++){
   const a=i/count*Math.PI*2;
   const height=radius*(.124-.032*band+.028*Math.sin(5*a+phase)+.018*Math.sin(11*a)+
    .009*Math.cos(25*a+phase)+.003*Math.sin(61*a+phase)+.005*rng());
   const x=Math.sin(a)*radius,z=Math.cos(a)*radius;
   positions.push(x,-22,z,x,height,z);
   const light=.93+.068*Math.cos(a*14+phase)+.04*Math.sin(a*42+phase);
   colors.push(foot.r,foot.g,foot.b,top.r*light,top.g*light,top.b*light);
   const j=start+i*2,k=start+(i+1)%count*2;
   indices.push(j,j+1,k,k,j+1,k+1);
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));geometry.setIndex(indices);
 const material=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false,depthWrite:false});
 const hills=new T.Mesh(geometry,material);
 hills.name="경주 분지의 산등성이";hills.renderOrder=91;root.add(hills);
 const day=new T.Color(0xffffff),dark=new T.Color(0x223452);
 return (eye,night,fog)=>{
  hills.position.set(eye.x,-fog*180,eye.z);
  hills.visible=fog<.98;
  material.color.copy(day).lerp(dark,night);
 };
}

// Low tufts with faceted petals. Build in slices, keeping the observatory's
// entrance, fence line and all mapped footpaths clear. One draw for the meadow.
export function* observatoryGarden(root,at,nearest){
 const rng=randomSeed(9451),positions=[],colors=[],indices=[];
 const tint=new T.Color(),green=new T.Color(),center=new T.Color(0xffbb31);
 const petals=[0xff709c,0xffcedd,0xfff4df,0xfa6b88,0xffb45d,0xffe67b];
 function vertex(x,y,z,c,f=1){
  positions.push(x,y,z);colors.push(c.r*f,c.g*f,c.b*f);
 }
 for(let i=0;i<2200;i++){
  if(i%220===0)yield;
  const side=i%2?1:-1,front=i<1450;
  const u=front?3+rng()*17:4+rng()*32;
  const v=front?14.2+Math.sin(u*.46)*.8+rng()**1.4*3.6:-14-rng()*6;
  const x=at.x+side*u,z=at.z+v;
  const path=nearest(x,z);
  if(path&&path.gap<path.width*.5+.33)continue;
  const h=.16+rng()*.34,tip=x+(rng()-.5)*.2;
  const n=positions.length/3;
  green.set(rng()<.45?0x75963a:0x4b7c39);
  vertex(x-.022,-.096,z,green,.42);vertex(x+.022,-.096,z,green,.42);vertex(tip,h,z,green,1.3);
  vertex(x+(rng()-.5)*.39,h*.67,z+.052,green,1.45);
  vertex(x-.068,-.096,z-.056,green,.4);vertex(x+.068,-.096,z+.056,green,.46);
  indices.push(n,n+2,n+1,n+4,n+3,n+5);
  if(rng()<.27)continue;
  const size=.055+rng()*.055,angle=rng()*6.28;
  const palette=front?Math.floor(rng()*4):4+Math.floor(rng()*2);
  tint.set(petals[palette]);
  vertex(tip,h,z,center);
  for(let j=0;j<6;j++){
   const a=j*Math.PI/3+angle,dx=Math.cos(a)*size,dz=Math.sin(a)*size;
   vertex(tip+dx,h+size*.37-dz*.68,z+dz,tint,j%2?.91:1.22);
   indices.push(n+6,n+7+(j+1)%6,n+7+j);
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));geometry.setIndex(indices);
 geometry.computeVertexNormals();geometry.computeBoundingSphere();
 const flowers=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
 flowers.name="첨성대 꽃단지";flowers.matrixAutoUpdate=false;
 flowers.receiveShadow=true;root.add(flowers);
 return flowers;
}
