import {graniteMaterial} from "./granite-material.js";
import {groundMaterial} from "./ground-texture.js";

const boxes=new Map(),tops=new Map();

// open: 윗면을 뺀 상자. 윗면에 따로 판석을 깔 때 쓴다.
export function graniteBoxGeometry(T,width,height,depth,open=false){
  const key=width+"/"+height+"/"+depth+(open?"/open":"");
  if(!boxes.has(key)){
    const geometry=new T.BoxGeometry(width,height,depth);
    const {position,normal,uv}=geometry.attributes;
    for(let i=0;i<uv.count;i++){
      const side=Math.abs(normal.getX(i))>.5,top=Math.abs(normal.getY(i))>.5;
      uv.setXY(i,side?position.getZ(i):position.getX(i),top?position.getZ(i):position.getY(i));
    }
    if(open){
      const triangles=Array.from(geometry.index.array);
      geometry.setIndex([...triangles.slice(0,12),...triangles.slice(18)]);
      geometry.clearGroups();
    }
    boxes.set(key,geometry);
  }
  return boxes.get(key);
}

// 월대나 돌다리처럼 넓은 윗면에는 돌 사진을 늘여 붙이지 않고 판석을 깐다.
// 사진 질감은 손에 잡히는 크기의 돌(기단, 난간, 계단)에서만 돌답게 보인다.
const broad=(width,depth)=>Math.min(width,depth)>=3.4&&width*depth>=24;
// turn: 상자를 돌려 놓을 때, 판석 줄이 상자를 따라 놓이도록 알려 주는 각도(rotation.y 와 같은 값).
export function graniteBox(T,parent,x,y,z,width,height,depth,turn=0){
  const paved=broad(width,depth);
  const mesh=new T.Mesh(graniteBoxGeometry(T,width,height,depth,paved),graniteMaterial(T));
  mesh.position.set(x,y,z);parent.add(mesh);
  if(paved){
    const key=width+"/"+depth;
    if(!tops.has(key)){
      const plane=new T.PlaneGeometry(width,depth);plane.rotateX(-Math.PI/2);
      tops.set(key,plane);
    }
    const top=new T.Mesh(tops.get(key),groundMaterial("flag",0xb6b1a4,{turn:-turn}));
    top.position.y=height/2;top.receiveShadow=true;mesh.add(top);
  }
  return mesh;
}
