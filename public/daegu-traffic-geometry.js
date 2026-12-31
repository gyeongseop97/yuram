import * as T from "three";
import {trafficCoachwork} from "./daegu-car-model.js";

// Weld small features of the same rental body at distance. Preserve paint
// boundaries, creases and UV-free vertex tints, and never touch rental buffers.
function reduce(g,step){
  const {position:p,normal:n,color:c}=g.attributes;
  const grid=new Map(),cell=new Uint32Array(p.count),centres=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const key=Math.round(x/step)*65536+Math.round(y/step)*256+Math.round(z/step);
    let j=grid.get(key);
    if(j===undefined){grid.set(key,j=centres.length);centres.push([0,0,0,0]);}
    cell[i]=j;
    const a=centres[j];a[0]+=x;a[1]+=y;a[2]+=z;a[3]++;
  }
  const pos=[],norm=[],col=[],idx=[],remap=new Int32Array(p.count).fill(-1);
  function point(i){
    if(remap[i]>=0)return remap[i];
    const [x,y,z,k]=centres[cell[i]];
    pos.push(x/k,y/k,z/k);norm.push(n.getX(i),n.getY(i),n.getZ(i));
    col.push(c.getX(i),c.getY(i),c.getZ(i));
    return remap[i]=pos.length/3-1;
  }
  const a=g.index.array;
  for(let i=0;i<a.length;i+=3){
    const x=cell[a[i]],y=cell[a[i+1]],z=cell[a[i+2]];
    if(x!==y&&x!==z&&y!==z)idx.push(point(a[i]),point(a[i+1]),point(a[i+2]));
  }
  const out=new T.BufferGeometry();
  for(const [name,data] of [["position",pos],["normal",norm],["color",col]])out.setAttribute(name,new T.Float32BufferAttribute(data,3));
  out.setIndex(idx);
  return out;
}
// One body pass for paint, trim, headlamps and brake lights. The material
// index is constant on each triangle, including seams between panels.
function combine(source,far){
  const g=new T.BufferGeometry(),names=["position","normal","color"];
  const pieces=[source.paint,source.trim,source.front,source.rear];
  const parts=far?pieces.map((p,i)=>reduce(p,[.154,.161,.066,.055][i])):pieces;
  const n=parts.reduce((t,p)=>t+p.attributes.position.count,0);
  const codes=new Uint8Array(n),index=[];
  for(const name of names){
    const buffer=new Float32Array(n*3);
    let offset=0;
    for(const p of parts){
      const a=p.attributes[name].array;
      buffer.set(a,offset);offset+=a.length;
    }
    g.setAttribute(name,new T.BufferAttribute(buffer,3));
  }
  let start=0;
  for(const [i,p] of parts.entries()){
    const end=start+p.attributes.position.count;
    codes.fill(i,start,end);
    for(const j of p.index.array)index.push(start+j);
    start=end;
  }
  g.setIndex(index);g.setAttribute("panel",new T.BufferAttribute(codes,1));
  return g;
}
const designs=new Map();
export function trafficGeometry(model,distant){
  let design=designs.get(model);
  if(!design){
    design={source:trafficCoachwork(model)};
    designs.set(model,design);
  }
  // A model seen only across a junction never needs its close-up buffers.
  // Both versions share the glazing and the source is released once baked.
  const key=distant?"far":"near";
  if(!design[key]){
    const {v,windows}=design.source;
    design[key]={v,windows,body:combine(design.source,distant)};
    if(design.near&&design.far)design.source=null;
  }
  return design[key];
}
