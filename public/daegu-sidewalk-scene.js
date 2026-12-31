import * as T from "three";
import {SIZE,groundAt} from "./daegu-art-grid.js";
import {pavingCanvas,pavingMeters} from "./daegu-paving-materials.js";
import {kerbSpan,snowBank} from "./snow-bank.js";
import {activateSidewalks,sidewalkSections,gutter,stoneWidth,vergeRise} from "./daegu-sidewalk.js";

let materials;
function stone(kind){
  const map=new T.CanvasTexture(pavingCanvas(kind));
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.anisotropy=8;map.colorSpace=T.SRGBColorSpace;
  // 발소리를 고를 때 읽는 바닥 종류.
  map.userData.feel="stone";
  return new T.MeshStandardMaterial({map,vertexColors:true,roughness:.92,side:T.DoubleSide});
}

// Reuse the adjacent terrain vertices when streaming a tile, including
// their exact triangle split. Only use full grade queries across a tile
// boundary or on the split faces of the retaining wall.
function sampler(geometry,left,north){
  const p=geometry?.attributes?.position;
  const n=SIZE/3,stride=n+1;
  if(!p||p.count!==stride*stride+4*n)return groundAt;
  const data=p.array;
  return (x,z)=>{
    const u=(x-left)/3,v=(z-north)/3;
    if(u<0||v<0||u>=n||v>=n)return groundAt(x,z);
    const i=u|0,j=v|0,s=u-i,t=v-j,k=(j*stride+i)*3+1;
    const h=data[k],top=data[k+stride*3+3];
    return s>t?h*(1-s)+data[k+3]*(s-t)+top*t:h*(1-t)+data[k+stride*3]*(t-s)+top*s;
  };
}

// The dirt and grass behind a kerb use the original ground texture, with
// the same UVs. Lift the shoulder, then blend its rear edge into the bank.
export function buildWalkway(sections,tile,geometry,banks){
  const left=(tile?.x??0)-SIZE/2,north=(tile?.z??0)-SIZE/2;
  const height=sampler(geometry,left,north);
  const position=[],uv=[],color=[],index=[[],[],[]];
  const base=(p,v)=>height(p.x+p.nx*v,p.z+p.nz*v);
  const row=(p,v,h,shade,st,kind=0)=>{
    const k=position.length/3,x=p.x+p.nx*v,z=p.z+p.nz*v;
    position.push(x,h,z);
    if(kind===2)uv.push((x-left)/SIZE,1-(z-north)/SIZE);
    else{
      const unit=kind?pavingMeters.walk:pavingMeters.curb;
      uv.push(p.u/unit,st/unit);
    }
    color.push(shade,shade,shade);
    return k;
  };
  function ring(p,verge){
    const edge=base(p,0),top=edge+p.h+.008,back=base(p,stoneWidth),inlet=base(p,-gutter);
    // A shallow concrete channel runs outside the edge line, then turns
    // up into the dark vertical face and the pale chamfer of the granite.
    const i=row(p,-gutter-.024,inlet+.019,.28,.024);
    row(p,-gutter+.018,inlet+.022,.91,.065);
    row(p,-.046,edge+.014,.75,.34);
    row(p,0,edge+.015,.21,.38);
    row(p,0,edge-.09,.24,.03);
    row(p,0,top-.026,.59,.27);
    row(p,.032,top,1.17,.31);
    row(p,stoneWidth-.023,back+p.h+.008,1.03,.525);
    row(p,stoneWidth,back+p.h-.004,.54,.55);
    row(p,stoneWidth,back-.08,.35,.63);
    if(verge){
      row(p,stoneWidth-.003,back+p.h-.013,1,0,2);
      for(const t of [.28,.7,1]){
        const v=stoneWidth+(p.width-stoneWidth)*t;
        row(p,v,base(p,v)+p.h*vergeRise(v,p.width)+(t===1?-.008:.002),1,0,2);
      }
    }else{
      row(p,stoneWidth,back+p.h+.003,.65,0,1);
      row(p,stoneWidth+.30,base(p,stoneWidth+.30)+p.h+.005,.79,.30,1);
      row(p,stoneWidth+.303,base(p,stoneWidth+.303)+p.h+.005,1,.30,1);
      for(let j=1;j<=3;j++){
        const v=stoneWidth+.303+(p.width-stoneWidth-.303)*j/3;
        row(p,v,base(p,v)+p.h+.005,1,v-stoneWidth,1);
      }
      const outer=base(p,p.width);
      row(p,p.width,outer+p.h+.005,.76,.2);
      row(p,p.width,outer-.13,.47,.03);
    }
    return i;
  }
  function face(n,a,b,c,d,sign){
    if(sign>0)index[n].push(a,b,c,c,d,a);
    else index[n].push(a,d,c,c,b,a);
  }
  // Cast-iron gratings are small quads in the same granite batch.
  function drain(a,b,i,j,side){
    const d=b.u-a.u;
    if(d<.9||Math.floor(b.u/18)===Math.floor(a.u/18)||a.h<.12||b.h<.12)return;
    const k=position.length/3;
    for(const t of [.5-.36/d,.5+.36/d])for(const q of [1,2]){
      for(let m=0;m<3;m++)position.push(position[(i+q)*3+m]*(1-t)+position[(j+q)*3+m]*t+(m===1?.006:0));
      uv.push(t<.5?.017:.983,q===1?.691:.984);color.push(1,1,1);
    }
    face(0,k,k+1,k+3,k+2,side);
  }
  let end,prior;
  for(let m=0;m<sections.length;m++){
    const {a,b,side,verge}=sections[m];
    const i=end===a&&sections[m-1].verge===verge?prior:ring(a,verge),j=ring(b,verge);
    const join=(k,n=0)=>face(n,i+k,i+k+1,j+k+1,j+k,side);
    for(let k=0;k<9;k++)if(k!==3)join(k);
    if(verge)for(let k=10;k<13;k++)join(k,2);
    else{
      for(let k=10;k<15;k++)join(k,1);
      join(16);
    }
    if(end!==a&&a.h>.01)face(0,i+4,i+6,i+8,i+9,side);
    if(sections[m+1]?.a!==b&&b.h>.01)face(0,j+4,j+6,j+8,j+9,-side);
    drain(a,b,i,j,side);
    if(banks)kerbSpan(banks,position,i,j);
    prior=j;end=b;
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(position,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setAttribute("color",new T.Float32BufferAttribute(color,3));
  g.setIndex(index[0].concat(index[1],index[2]));
  let at=0;
  index.forEach((batch,i)=>{
    if(batch.length)g.addGroup(at,batch.length,i);
    at+=batch.length;
  });
  g.computeVertexNormals();
  return g;
}
export function addWalkways(tile,terrain){
  const sections=sidewalkSections(tile);
  if(!sections.length)return;
  materials??=[stone("curb"),stone("walk")];
  const banks=[],g=buildWalkway(sections,tile,terrain.geometry,banks),m=new T.Mesh(g,[...materials,terrain.material]);
  snowBank(m,banks);
  m.name="대구 보도와 경계석";m.matrixAutoUpdate=false;m.receiveShadow=true;
  terrain.add(m);
  const release=activateSidewalks(sections);
  terrain.userData.releaseWalks=()=>{release();g.dispose();};
}
