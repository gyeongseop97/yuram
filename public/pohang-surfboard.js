import {parts} from "./travel-parts.js";
import {profile} from "./model-profiles.js";
import * as T from "three";

// Stations along the stringer: tail to nose, half-width, rocker and half-thickness.
const stations=[
 [-1.16,.03,.064,.010],[-1.09,.15,.045,.025],[-.92,.22,.019,.039],
 [-.62,.29,.007,.048],[-.25,.325,0,.052],[.17,.33,.002,.052],
 [.51,.302,.016,.047],[.82,.247,.049,.040],[1.05,.16,.10,.028],[1.22,.013,.164,.009]
];
const sections=[];
for(let i=0;i<stations.length;i++){
 const a=stations[i],b=stations[i+1];
 sections.push(a);
 if(b)sections.push(a.map((v,j)=>j===0?(v+b[j])*.5:
  (9*(v+b[j])-(stations[i-1]??a)[j]-(stations[i+2]??b)[j])/16));
}
const railSteps=24;
const shapes=new Map(),finish=new T.MeshStandardMaterial({vertexColors:true,roughness:.39});
// The front of the wide midpoint is an actual vertex on each rail of the blank.
const [gripZ,gripWidth,gripRocker]=stations[5];
const railContact=new T.Vector3();
export function carrySurfboard(board,model){
 const side=model.surfboardCarrySide,hand=model.arms[side<0?0:1].hand;
 if(board.parent===hand)return;
 hand.add(board);
 const scale=1/(model.body.scale.x*hand.scale.x);
 board.scale.setScalar(scale);
 board.rotation.set(-.035,0,side*1.46,"XYZ");
 railContact.set(side*gripWidth,gripRocker,gripZ).applyQuaternion(board.quaternion).multiplyScalar(scale);
 board.position.set(0,-.076,.024).sub(railContact);
}
function blank(){
 const points=[],indices=[];
 for(const [z,width,rocker,half] of sections){
  for(let j=0;j<railSteps;j++){
   const phi=j/railSteps*Math.PI*2;
   points.push(width*Math.cos(phi),rocker+half*Math.sin(phi),z);
  }
 }
 for(let i=1;i<sections.length;i++)for(let j=0;j<railSteps;j++){
  const base=(i-1)*railSteps,start=base+j,next=base+(j+1)%railSteps;
  indices.push(start,next,start+railSteps,next,next+railSteps,start+railSteps);
 }
 for(let j=1;j<railSteps-1;j++){
  const tip=(sections.length-1)*railSteps;
  indices.push(0,j+1,j,tip,tip+j,tip+j+1);
 }
 const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(points,3));
 geo.setIndex(indices);geo.computeVertexNormals();return geo;
}
// The graphics and grip foam follow the same curved stringer as the board.
// Exact surface heights avoid a visible gap when the board is carried.
function band(start,end,left,right,lift=.002,flair=0){
 const vertices=[],indices=[],columns=7;
 for(let i=start;i<=end;i++){
  const [z,w,rocker,thick]=sections[i];
  for(let j=0;j<columns;j++){
   const x=left+(right-left)*j/(columns-1);
   const front=i===end,back=i===start;
   const dz=flair*Math.abs(x)*(front?-.6:back?1:0);
   const next=sections[dz<0?i-1:i+1]??sections[i];
   const f=dz?dz/(next[0]-z):0;
   const rad=w+f*(next[1]-w),height=rocker+f*(next[2]-rocker);
   const y=height+(thick+f*(next[3]-thick))*Math.sqrt(1-x*x);
   vertices.push(rad*x,y+(front||back||!j||j===columns-1?.0019:lift),z+dz);
   const k=(i-start)*columns+j;
   if(i>start&&j>0)indices.push(k-columns-1,k-1,k-columns,k-1,k,k-columns);
  }
 }
 const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
 g.setIndex(indices);g.computeVertexNormals();return g;
}
function boardShape(index){
 const kit=parts(T),cream=0xfff3d9,navy=0x1b4651,base=[0xffc16a,0x66d5cc,0xf48876][index],
   accent=[0xe36b40,0x0f7d91,0x943c62][index];
 kit.add(blank(),base);
 kit.add(band(0,18,-.022,.022),0x966337);
 kit.add(band(12,15,-.85,.85,.004,.095),cream);
 kit.add(band(13,14,-.84,.84,.006,.061),accent);
 const fin=profile(T,[[-.178,.002,.005,0,-.215],[-.165,.005,.036,0,-.175],[-.142,.007,.052,0,-.126],
   [-.096,.009,.073,0,-.08],[-.035,.01,.112,0,-.018],[.024,.009,.134]],
   {key:"surf-skeg",sides:10,paint:j=>j<2?0xf37d50:navy});
 for(const side of [-1,1]){
  kit.add(band(2,7,side<0?-.76:.065,side<0?-.065:.76,.012,.09),navy);
  kit.add(band(3,13,side<0?-.949:.883,side<0?-.883:.949,.004),accent);
  kit.add(fin,0xffffff,side*.154,-.025,-.59,.81,.76,.76,0,side*.064,side*.16);
  for(let j=3;j<=6;j++){
   const [z,w,h,t]=sections[j];
   kit.tube(0x356b71,.004,[.14,.41,.64].map(x=>[side*x*w,h+t*Math.sqrt(1-x*x)+.012,z-.033*x]),3,5);
  }
 }
 kit.add(fin,0xffffff,0,-.027,-.83);
 return kit.finish();
}
export function surfboard(index=0){
 const group=new T.Group();group.name="영일대 서핑보드";
 const style=index%3;
 if(!shapes.has(style))shapes.set(style,boardShape(style));
 const deck=new T.Mesh(shapes.get(style),finish);deck.castShadow=deck.receiveShadow=true;
 group.add(deck);return group;
}
