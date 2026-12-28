// 로우폴리 나무: 덩어리 모양이 빈틈없이 닫혀 있고, 면이 또렷이 꺾여 보이는 평면 음영을 쓰며,
// 다른 모듈이 기대는 약속(도형 이름, 꼭짓점 색 자리, 먼 거리용 짝)을 지키는지 확인한다.
import assert from "node:assert/strict";
import * as T from "three";
import {makeTreeBuilder,distantCrown,treePalettes,treeStyles} from "../public/lowpoly-trees.js";

let seed=7;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const parts=[],lods=[];
const kit=makeTreeBuilder(T,null,{rand,clearance:{meshFits:()=>true,trim:()=>true},
  snapshotPart:mesh=>parts.push({geometry:mesh.geometry,material:mesh.material,name:mesh.name,scale:mesh.scale.clone()}),
  registerCrownLod:(near,far,range)=>lods.push({near,far,range})});
for(const style of treeStyles)for(const palette of Object.keys(treePalettes)){
  const tree=kit.grow(0,0,{height:7,spread:5,style,palette});
  assert.ok(tree&&tree.top.y>3,`${style}/${palette} 나무가 자라야 한다`);
}
const crowns=new Set(parts.filter(p=>p.name==="Tree crown").map(p=>p.geometry));
const limbs=new Set(parts.filter(p=>p.name==="Tree limb").map(p=>p.geometry));
assert.equal(limbs.size,1,"줄기와 가지는 한 도형을 같이 쓴다");
assert.equal(crowns.size,8,"수관 덩어리는 작은 것 셋, 중간 것 셋, 큰 것 둘");
// 닫힌 그물인지: 모든 모서리가 정확히 두 면에 걸쳐야 한다.
function closed(geometry){
  const index=geometry.index.array,edges=new Map();
  for(let i=0;i<index.length;i+=3)for(let k=0;k<3;k++){
    const a=index[i+k],b=index[i+(k+1)%3],key=a<b?a+"/"+b:b+"/"+a;
    edges.set(key,(edges.get(key)??0)+1);
  }
  return [...edges.values()].every(count=>count===2);
}
const faces=g=>g.index.count/3;
for(const geometry of [...crowns,...limbs,distantCrown(T),...lods.map(l=>l.far)]){
  assert.ok(geometry.index,"꼭짓점을 함께 쓰는 그물이어야 한다");
  assert.ok(closed(geometry),`${geometry.type} 에 벌어진 틈이 있다`);
  const color=geometry.attributes.color;
  assert.ok(color&&color.count===geometry.attributes.position.count&&color.array.every(v=>v===1),"꼭짓점 색 자리는 흰색으로 채운다");
  assert.ok(geometry.boundingBox,"가지치기 판정에 쓰는 경계 상자");
}
for(const geometry of crowns){
  assert.equal(geometry.type,"TreeCrownGeometry");
  assert.ok([20,80,180].includes(faces(geometry)),"정이십면체의 모서리를 1·2·3등분한 면 수");
  // 울퉁불퉁하되 과하지 않게: 반지름이 0.8~1.2 사이.
  const p=geometry.attributes.position;let least=9,most=0;
  for(let i=0;i<p.count;i++){const r=Math.hypot(p.getX(i),p.getY(i),p.getZ(i));least=Math.min(least,r);most=Math.max(most,r);}
  assert.ok(least>.8&&most<1.2&&most-least>.05,`덩어리 반지름 ${least.toFixed(2)}~${most.toFixed(2)}`);
}
assert.equal([...limbs][0].type,"TreeLimbGeometry");
assert.equal(faces([...limbs][0]),20,"여섯 모 기둥: 옆면 12 + 위아래 8");
// 먼 거리용 짝: 중간·큰 덩어리마다 한 단계 성긴 짝이 하나씩, 서로 겹치지 않게.
assert.equal(lods.length,5);
assert.equal(new Set(lods.map(l=>l.far)).size,5,"먼 거리용 도형을 여러 짝이 같이 쓰면 안 된다");
for(const {near,far,range} of lods){
  assert.ok(crowns.has(near)&&faces(far)==={80:20,180:80}[faces(near)]&&range==={80:125,180:150}[faces(near)]);
}
// 재질: 면이 꺾여 보이는 평면 음영, 무늬 없이 한 가지 색.
for(const {material} of parts){
  assert.equal(material.flatShading,true,"로우폴리 나무는 평면 음영을 쓴다");
  assert.equal(material.map,null);
  assert.ok(material.vertexColors&&material.userData.treeTint,"여러 색을 한 번에 그리는 쪽의 약속");
  assert.equal(material.onBeforeCompile.toString(),new T.MeshStandardMaterial().onBeforeCompile.toString(),"잎 무늬 셰이더를 덧씌우지 않는다");
}
assert.ok(parts.some(p=>p.material.userData.seasonFoliage==="leaf")&&parts.some(p=>p.material.userData.seasonFoliage==="evergreen"));
console.log(`Lowpoly trees: 나무 ${treeStyles.length*Object.keys(treePalettes).length}그루, 부품 ${parts.length}개의 도형·재질·먼 거리 짝 확인.`);
