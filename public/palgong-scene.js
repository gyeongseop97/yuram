import * as T from "three";
import {mountainAt,mountainRoad,mountainZone,mountainStops} from "./palgong.js";
import {wetAsphalt} from "./daegu-paving-materials.js";

const line=mountainRoad.points,segment=48;
const at=(p,u,h=0,t=0)=>[p.x-p.dz*u+p.dx*t,p.h+h,p.z+p.dx*u+p.dz*t];
const colour=new T.Color(),dummy=new T.Object3D();
const asphaltMaterial=()=>{
  let seed=213;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const data=new Uint8Array(256*256*4);
  for(let i=0;i<data.length;i+=4){
    const n=213+35*rand()-32*rand()-(rand()<.04?39:0);
    data.set([n,n,n,255],i);
  }
  const tex=new T.DataTexture(data,256,256);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.anisotropy=4;tex.needsUpdate=true;
  return wetAsphalt(new T.MeshStandardMaterial({roughness:.87,vertexColors:true,map:tex,side:T.DoubleSide}));
};
function meshBuilder(){
  const positions=[],colours=[],uv=[],indices=[];
  function strip(a,b,l,r,yl,yr,hex,shade=1,next=shade){
    const i=positions.length/3;
    for(const p of [a,b])for(const [x,y] of [[l,yl],[r,yr]]){
      const u=typeof x==="function"?x(p):x;
      positions.push(...at(p,u,typeof y==="function"?y(p):y));
      colour.setHex(hex).multiplyScalar(p===a?shade:next);
      colours.push(colour.r,colour.g,colour.b);uv.push(u*.53,p.s*.53);
    }
    indices.push(i,i+1,i+2,i+1,i+3,i+2);
  }
  function build(material){
    const g=new T.BufferGeometry();
    for(const [name,data,n] of [["position",positions,3],["color",colours,3],["uv",uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(data,n));
    g.setIndex(indices);g.computeVertexNormals();
    const m=new T.Mesh(g,material);m.receiveShadow=true;return m;
  }
  return {strip,build};
}
// One mipmapped canopy texture shared by all trees, generated on first visit.
function leaves(){
  if(!globalThis.document?.createElement)return new T.MeshLambertMaterial();
  const canvas=document.createElement("canvas");canvas.width=canvas.height=512;
  const ctx=canvas.getContext("2d");
  let seed=6824;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let i=0;i<530;i++){
    const x=rand()*512,y=rand()*512,base=88+rand()*108;
    for(let k=0;k<47;k++){
      const a=rand()*Math.PI*2,r=rand()*29,l=Math.min(255,base+k*1.48+rand()*33);
      const px=(x+Math.cos(a)*r+512)%512,py=(y+Math.sin(a)*r+512)%512;
      ctx.fillStyle="rgb("+l+","+l+","+l*.87+")";
      ctx.beginPath();ctx.ellipse(px,py,2+rand()*5,1.8+rand()*2.2,a,0,Math.PI*2);ctx.fill();
    }
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.repeat.set(1.7,1);
  const m=new T.MeshLambertMaterial({map:tex,alphaTest:.48,vertexColors:true});
  return m;
}
function crown(){
  const g=new T.IcosahedronGeometry(1,0),p=g.attributes.position,c=[];
  for(let i=0;i<p.count;i++){
    const k=.76+p.getY(i)*.42;c.push(k,k*1.08,k*.88);
  }
  g.setAttribute("color",new T.Float32BufferAttribute(c,3));return g;
}
function roadSign(text,assets){
  if(assets.signs.has(text))return assets.signs.get(text);
  const cv=document.createElement("canvas");cv.width=512;cv.height=176;
  const c=cv.getContext("2d");
  c.fillStyle="#076a50";c.fillRect(0,0,512,176);c.lineWidth=6;c.strokeStyle="white";
  c.strokeRect(6,6,500,164);c.fillStyle="white";c.textAlign="center";
  c.font="bold 56px sans-serif";c.fillText(text,256,84,464);
  c.font="bold 30px sans-serif";c.fillText("팔공산로   Palgongsan-ro",256,140,446);
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const m=new T.MeshBasicMaterial({map,toneMapped:false});
  assets.signs.set(text,m);return m;
}
function groupFor(first,assets){
  const end=Math.min(first+segment,line.length-1);
  const group=new T.Group(),road=meshBuilder(),bank=meshBuilder();
  let seed=first+784;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const sets=[[],[],[]];
  function put(type,xyz,size,color,yaw=0,roll=0,pitch=0){
    sets[type].push([xyz,size,color,yaw,roll,pitch]);
  }
  function rail(p,q,u,h,w,d,hex){
    const a=at(p,u,h),b=at(q,u,h),x=b[0]-a[0],z=b[2]-a[2],y=b[1]-a[1];
    put(0,a.map((v,i)=>(v+b[i])/2),[w,d,Math.hypot(x,y,z)+.008],hex,Math.atan2(x,z),0,-Math.atan2(y,Math.hypot(x,z)));
  }
  function sign(p,s,text){
    if(!globalThis.document?.createElement)return;
    const angle=Math.atan2(-p.dx*s,-p.dz*s);
    const u=s*(p.width+1.47);
    const m=new T.Mesh(new T.PlaneGeometry(2.96,1.02),roadSign(text,assets));
    m.position.set(...at(p,u,3.14,-s*.055));m.rotation.y=angle;
    group.add(m);put(0,at(p,u,3.14),[2.98,1.04,.085],0x53615b,angle);
    put(1,at(p,u,1.5),[.07,3,.07],0x858681);
  }
  const shade=p=>.81+.105*Math.sin(p.s*.28)+.076*Math.sin(p.s*.86);
  for(let i=first;i<end;i++){
    const p=line[i],q=line[i+1],yaw=Math.atan2(p.dx,p.dz);
    const bend=p.dx*q.dz-p.dz*q.dx;
    const a=shade(p),b=shade(q);
    for(const [j,stop] of mountainStops.entries()){
      const direction=j===0?-1:1;
      if(stop.index===i)sign(p,direction,j===0||j===3?"↶  회차 구간":stop.name);
      if(j>0&&j<3&&stop.index===i+1)sign(p,-1,stop.name);
    }
    for(const [edge,s] of [[i===0?p:null,-1],[i===line.length-2?q:null,1]])if(edge){
      // Let the forest continue past the playable turnaround.
      put(0,at(edge,0,-2.5,s*60),[260,4.96,120],0x58743a,yaw);
      for(let n=0;n<40;n++){
        const x=(n%20-10)*4.4,t=13+Math.floor(n/20)*12,h=7+rand()*5;
        put(1,at(edge,x,h*.3,s*t),[.24,h*.72,.24],0x493824);
        put(2,at(edge,x,h*.82,s*t),[5,h*.67,5],0x668641,rand());
        put(2,at(edge,x,1,s*(t-4)),[4,2.2,3],0x6a8137,rand());
      }
      put(0,at(edge,0,.64),[2*edge.width,.37,.18],0xced3d1,yaw);
      for(let u=-8;u<=8;u+=2){
        put(0,at(edge,u,.32),[.14,.64,.14],0x797c77,yaw);
        put(0,at(edge,u,.64),[.66,.37,.195],0xeba431,yaw);
      }
    }
    road.strip(p,q,v=>-v.width,v=>v.width,0,0,0x67686c,a,b);
    road.strip(p,q,-.071,.071,.012,.012,0xffbf36,a,b);
    for(const s of [-1,1]){
      const off=u=>v=>s*(v.width+u);
      road.strip(p,q,off(-.32),off(-.205),.011,.011,0xf4bd42,a,b);
      const valley=s===1;
      bank.strip(p,q,off(0),off(.03),0,.144,0xc6c4b8);
      bank.strip(p,q,off(.03),off(.24),.144,.15,0xd8d6c9);
      bank.strip(p,q,off(.24),off(1.86),.15,.16,0x917c69);
      const rise=v=>valley?-.28+.23*Math.sin(v.s*.007):.52+.29*Math.sin(v.s*.014);
      let last=.16;
      for(const [u,r,hex] of [[1.86,4,0x6d7944],[4,9,0x5c733a],[9,20,0x506938],[20,46,0x516f3d],[46,100,0x48633b],[100,230,0x526943]]){
        const y=v=>.16+(r-1.86)*rise(v)+(r>46&&valley?(r-46)*.6:0);
        bank.strip(p,q,off(u),off(r),last,y,hex);last=y;
      }
      const edge=p.width;
      if(p.width<4.2&&q.width<4.2&&valley&&Math.sin(p.s*.015)>.02){
        rail(p,q,4.6,.62,.106,.216,0x888f91);rail(p,q,4.6,.746,.129,.055,0xd2d6cf);
        rail(p,q,4.6,.51,.13,.047,0xb9bcbf);
        put(0,at(p,4.6,.41),[.105,.82,.099],0x7e8384,yaw);
        if(i%3===0)put(0,at(p,4.59,.88),[.13,.15,.073],0xffb32a,yaw);
      }
      if(s*bend<-.018&&i%4===0){
        const u=s*(edge+1.22);
        put(0,at(p,u,.84),[.079,1.68,.079],0x868983);
        put(0,at(p,u,1.64),[.75,.81,.047],0xfac338,yaw);
        for(const f of [-1,1])put(0,at(p,u,1.64+f*.14),[.171,.495,.067],0x181b20,yaw,f*s*.77);
      }
      if(Math.floor(p.s/41)!==Math.floor(q.s/41)&&s===-1){
        put(1,at(p,-edge-1.54,4.2),[.15,8.41,.15],0x989589);
        put(0,at(p,-edge-1.54,7.94),[1.52,.128,.126],0x4c5056,yaw);
        for(const k of [-.55,0,.55])put(1,at(p,-edge-1.54+k,8.14),[.093,.38,.093],0x3f464d);
      }
      if(s===-1){
        for(const u of [-.55,0,.55]){
          const sag=v=>.53*Math.sin(v.s*Math.PI/41)**2;
          const wire=at(p,-edge-1.54+u,8.28-sag(p)),other=at(q,-q.width-1.54+u,8.28-sag(q));
          const [dx,dy,dz]=other.map((v,i)=>v-wire[i]);
          put(0,wire.map((v,i)=>(v+other[i])/2),[.018,.018,Math.hypot(dx,dy,dz)+.015],0x25272b,Math.atan2(dx,dz),0,-Math.atan2(dy,Math.hypot(dx,dz)));
        }
      }
      const k0=Math.floor(p.s/5),k1=Math.floor(q.s/5);
      for(let k=k0;k<k1;k++){
        for(const u of [edge+1.27+rand()*.5,edge+4+rand()*3,edge+10+rand()*7,edge+20+rand()*24]){
          const close=u<edge+3,height=(close?6:8)+rand()*(close?4:9);
          const y=.13+Math.max(0,u-edge-1.86)*rise(p),x=s*u,t=rand()*3;
          const [tx,,tz]=at(p,x,y,t),check=mountainAt(tx,tz);
          if(check&&check.d<check.width+1)continue;
          const trunk=.064+height*.009;
          if(close)for(const branch of [-1,1])put(1,at(p,x+branch*.67,y+height*.49,t),[.087,height*.32,.087],0x493824,0,-branch*.58);
          put(1,at(p,x,y+height*.32-.5,t),[trunk,height*.72+1,trunk],0x4e4034,yaw);
          const canopy=height*(close?.293:.35);
          for(let l=0;l<(close?5:3);l++){
            const dir=2*Math.PI*l/4+rand()*.52;
            const size=canopy*(.62+rand()*.48);
            const h=y+height*(l===0?.91:.66+rand()*.14);
            const color=[0x609544,0x538e49,0x9fb936,0x86ab38,0xafbf57,0x47855d][Math.floor(rand()*6)];
            put(2,at(p,x+Math.cos(dir)*canopy*.55,h,t+Math.sin(dir)*canopy*.56),[size,size*(.87+rand()*.44),size*.91],color,dir,rand()*.35);
          }
          if(u<edge+8)for(let j=0;j<3;j++)put(2,at(p,x+s*rand(),y+.27,t+j*.98),[1.24,.48+rand(),1.05],j===1?0x687e39:0x45592e,rand());
        }
      }
    }
  }
  group.add(road.build(assets.surface),bank.build(assets.land));
  sets.forEach((set,type)=>{
    const m=new T.InstancedMesh(assets.shape[type],type===2?assets.foliage:assets.props,set.length);
    for(const [i,[pos,size,color,yaw,roll,pitch]] of set.entries()){
      dummy.position.set(...pos);dummy.rotation.set(pitch,yaw,roll,"YXZ");dummy.scale.set(...size);
      dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);m.setColorAt(i,colour.setHex(color));
    }
    m.receiveShadow=true;m.castShadow=true;group.add(m);
  });
  return group;
}
export function mountainScene(parent,refresh){
  let assets,index=-100,tier;
  const live=new Map();
  const drop=(i,g)=>{parent.remove(g);for(const m of g.children)if(m.isInstancedMesh)m.dispose();else m.geometry.dispose();live.delete(i);};
  return (eye,quality)=>{
    const near=mountainZone(eye.x,eye.z)&&mountainAt(eye.x,eye.z);
    if(!near){if(live.size){for(const [i,g] of live)drop(i,g);index=-100;refresh?.();}return;}
    const centre=Math.floor(near.p.index/segment);
    if(index===centre&&tier===quality)return;
    index=centre;tier=quality;
    if(!assets)assets={signs:new Map(),surface:asphaltMaterial(),land:new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),
      foliage:leaves(),props:new T.MeshStandardMaterial({roughness:.94}),shape:[new T.BoxGeometry(),new T.CylinderGeometry(.69,1,1,7),crown()]};
    const radius=quality==="high"?3:2;
    for(const [i,g] of live)if(Math.abs(i-index)>radius)drop(i,g);
    for(let i=Math.max(0,index-radius);i<=index+radius&&i*segment<line.length-1;i++){
      if(!live.has(i)){const g=groupFor(i*segment,assets);parent.add(g);live.set(i,g);}
      for(const m of live.get(i).children)if(m.isInstancedMesh)m.castShadow=quality!=="low"&&Math.abs(i-index)<=1;
    }
    refresh?.();
  };
}