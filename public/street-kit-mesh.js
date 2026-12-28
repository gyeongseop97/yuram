// 거리 키트(street-kit.js)의 구간을 화면에 올릴 메시로 만든다.
// 모든 도시가 대구와 같은 화강석 연석·보도 포장 질감을 함께 쓴다.
import * as T from "three";
import {pavingCanvas,wetAsphalt,asphaltMap} from "./daegu-paving-materials.js";
import {sweepKerbs} from "./street-kit.js";

let shared;
function stone(kind){
  const map=new T.CanvasTexture(pavingCanvas(kind));
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=8;map.colorSpace=T.SRGBColorSpace;
  // 발소리를 고를 때 읽는 바닥 종류.
  map.userData.feel="stone";
  return new T.MeshStandardMaterial({map,vertexColors:true,roughness:.92,side:T.DoubleSide});
}
// [연석, 보도] 순서. 구운 음영이 정점 색에 들어 있다.
export const kerbMaterials=()=>shared??=[stone("curb"),stone("walk")];

// ground(x,z)는 차도 면의 높이. flat 이면 보도 면의 중간 줄을 생략한다.
export function kerbMesh(sections,ground,options){
  const {stone:s,walk:w}=sweepKerbs(sections,ground,options);
  const count=s.position.length/3,g=new T.BufferGeometry();
  for(const [name,size] of [["position",3],["uv",2],["color",3]]){
    const joined=new Float32Array(s[name].length+w[name].length);
    joined.set(s[name]);joined.set(w[name],s[name].length);
    g.setAttribute(name,new T.BufferAttribute(joined,size));
  }
  const total=count+w.position.length/3,index=new (total>65535?Uint32Array:Uint16Array)(s.index.length+w.index.length);
  index.set(s.index);
  for(let i=0;i<w.index.length;i++)index[s.index.length+i]=w.index[i]+count;
  g.setIndex(new T.BufferAttribute(index,1));
  if(s.index.length)g.addGroup(0,s.index.length,0);
  if(w.index.length)g.addGroup(s.index.length,w.index.length,1);
  g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,kerbMaterials());
  mesh.name="보도와 경계석";mesh.matrixAutoUpdate=false;mesh.receiveShadow=true;
  return mesh;
}

// 보도 면이 이미 있는 곳(서울)에 세우는 연석. 한 재질이라 지형에 입히고 구획별로 묶을 수 있다.
export function kerbStoneMesh(sections,ground){
  const {stone:s}=sweepKerbs(sections,ground,{flat:true});
  if(!s.index.length)return null;
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(s.position,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(s.uv,2));
  g.setAttribute("color",new T.Float32BufferAttribute(s.color,3));
  g.setIndex(s.index);g.computeVertexNormals();
  const mesh=new T.Mesh(g,kerbMaterials()[0]);
  mesh.name="경계석";mesh.receiveShadow=true;
  return mesh;
}

// 모든 도시의 차도가 함께 쓰는 아스팔트. 질감 한 장이 12 m 를 덮는다(pavingMeters.street).
let road;
export const asphaltMaterial=()=>road??=wetAsphalt(new T.MeshStandardMaterial({map:asphaltMap(),roughness:.95,side:T.DoubleSide}));

// 멀리 있는 거리를 통째로 건너뛸 수 있게 구간을 구획별로 나눈다. 구간의 순서는 그대로 둔다.
export function kerbCells(sections,size=96){
  const cells=new Map();
  for(const s of sections){
    const u=Math.floor((s.a.x+s.b.x)/2/size),v=Math.floor((s.a.z+s.b.z)/2/size),key=u+","+v;
    let cell=cells.get(key);
    if(!cell)cells.set(key,cell={x:(u+.5)*size,z:(v+.5)*size,sections:[]});
    cell.sections.push(s);
  }
  return [...cells.values()];
}
