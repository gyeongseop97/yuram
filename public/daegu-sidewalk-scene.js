import * as T from "three";
import {surfaceAt} from "./daegu-art-grid.js";
import {pavingCanvas,pavingMeters} from "./daegu-paving-materials.js";
import {activateSidewalks,sidewalkSections} from "./daegu-sidewalk.js";

let materials;
function stone(kind){
  const map=new T.CanvasTexture(pavingCanvas(kind));
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=8;map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map,vertexColors:true,roughness:.92,side:T.DoubleSide});
}

// One indexed mesh per near terrain tile. Longitudinal UVs follow road
// chainage so joints don't float when the camera or the streaming grid moves.
export function buildWalkway(sections){
  const position=[],uv=[],color=[],index=[[],[]];
  const base=(p,v)=>surfaceAt(p.x+p.nx*v,p.z+p.nz*v);
  const row=(p,v,h,shade,st,kind=0)=>{
    const k=position.length/3,unit=kind?pavingMeters.walk:pavingMeters.curb;
    position.push(p.x+p.nx*v,h,p.z+p.nz*v);
    uv.push(p.u/unit,st/unit);color.push(shade,shade,shade);
    return k;
  };
  function ring(p){
    const edge=base(p,0),top=edge+p.h+.008,outer=base(p,p.width);
    const i=row(p,-.23,base(p,-.23)+.016,.62,.02);
    row(p,-.04,edge+.016,.48,.21);
    row(p,0,edge+.016,.24,.25);
    row(p,0,edge-.085,.44,.02);
    row(p,0,top-.021,.82,.25);
    row(p,.025,top,1.07,.28);
    row(p,.228,base(p,.228)+p.h+.008,1,.48);
    row(p,.246,base(p,.246)+p.h+.003,.55,.50);
    row(p,.246,base(p,.246)+p.h+.003,.68,0,1);
    row(p,.546,base(p,.546)+p.h+.005,.76,.30,1);
    row(p,.549,base(p,.549)+p.h+.005,1,.30,1);
    for(let j=1;j<=3;j++){
      const v=.549+(p.width-.549)*j/3;
      row(p,v,base(p,v)+p.h+.005,1,v-.249,1);
    }
    row(p,p.width,outer+p.h+.005,.79,.18);
    row(p,p.width,outer-.13,.57,0);
    return i;
  }
  function face(n,a,b,c,d,sign){
    if(sign>0)index[n].push(a,b,c,c,d,a);
    else index[n].push(a,d,c,c,b,a);
  }
  let end,prior;
  for(const {a,b,side} of sections){
    const i=end===a?prior:ring(a),j=ring(b);
    for(let k=0;k<15;k++){
      if(k===2||k===7||k===13)continue;
      face(k>=8&&k<=12?1:0,i+k,i+k+1,j+k+1,j+k,side);
    }
    if(end!==a&&a.h>.01)face(0,i+3,i+5,i+14,i+15,side);
    prior=j;end=b;
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(position,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setAttribute("color",new T.Float32BufferAttribute(color,3));
  g.setIndex(index[0].concat(index[1]));
  g.addGroup(0,index[0].length,0);g.addGroup(index[0].length,index[1].length,1);
  g.computeVertexNormals();
  return g;
}
export function addWalkways(tile,terrain){
  const sections=sidewalkSections(tile);
  if(!sections.length)return;
  materials??=[stone("curb"),stone("walk")];
  const g=buildWalkway(sections),m=new T.Mesh(g,materials);
  m.name="대구 보도와 경계석";m.matrixAutoUpdate=false;m.receiveShadow=true;
  terrain.add(m);
  const release=activateSidewalks(sections);
  terrain.userData.releaseWalks=()=>{release();g.dispose();};
}
