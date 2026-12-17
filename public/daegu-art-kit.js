import * as T from "three";
import {surfaceAt} from "./daegu-art-grid.js";
import {districtMeshes,localFrame,registerDistrictLod,updateDistrictBatches,randomSeed} from "./gyeongju-mesh.js";
import {makeTreeBuilder} from "./lowpoly-trees.js";

// Panels have one draw per 90 m block, even on streets with many unique signs.
function panels(root){
  const groups=new Map(),tint=new T.Color();
  function quad(material,x,y,z,yaw,w,h,color=0xffffff,uv=[0,0,1,1]){
    const id=material.id;
    let group=groups.get(id);
    if(!group){group={material,pos:[],tint:[],uv:[],index:[]};groups.set(id,group);}
    const n=group.pos.length/3,dx=w*.5*Math.cos(yaw),dz=-w*.5*Math.sin(yaw);
    group.pos.push(x-dx,y-h/2,z-dz,x+dx,y-h/2,z+dz,x+dx,y+h/2,z+dz,x-dx,y+h/2,z-dz);
    tint.set(color);
    for(let i=0;i<4;i++)group.tint.push(tint.r,tint.g,tint.b);
    const [s,t,u,v]=uv;
    group.uv.push(s,t,u,t,u,v,s,v);
    group.index.push(n,n+1,n+2,n,n+2,n+3);
  }
  function finish(){
    for(const {pos,tint,uv,index,material} of groups.values()){
      const g=new T.BufferGeometry();
      g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
      g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
      g.setAttribute("color",new T.Float32BufferAttribute(tint,3));
      g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();
      const mesh=new T.Mesh(g,material);
      mesh.matrixAutoUpdate=false;mesh.receiveShadow=true;
      mesh.userData.viewRange=material.userData.daeguRange;
      root.add(mesh);
    }
    groups.clear();
  }
  return {quad,finish};
}

const canvas=(w,h)=>{const c=document.createElement("canvas");c.width=w;c.height=h;return c;};
function texture(c,wrap=false){
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  if(wrap)tex.wrapT=tex.wrapS=T.RepeatWrapping;
  return tex;
}

// One grid for daylight, a sparse second grid for windows which light up at dusk.
function windows(){
  const day=canvas(512,512),lights=canvas(512,512),rng=randomSeed(421);
  for(const [surface,dark] of [[day,false],[lights,true]]){
    const g=surface.getContext("2d");g.fillStyle=dark?"black":"#414951";g.fillRect(0,0,512,512);
    for(let x=0;x<512;x+=64)for(let y=0;y<512;y+=64){
      const grad=g.createLinearGradient(x,y,x+20,y+60);
      if(!dark){
        grad.addColorStop(0,"#6991a6");grad.addColorStop(.55,"#9ebccc");grad.addColorStop(1,"#567282");
      }else{
        const bulb=rng()<.47?"#f6b35f":rng()<.58?"#ffffcf":"#8fdafa";
        grad.addColorStop(0,bulb);grad.addColorStop(.72,bulb);grad.addColorStop(1,"#a25b42");
      }
      if(dark&&rng()<.45)continue;
      g.fillStyle=grad;g.fillRect(x+1,y+3,62,58);
      g.fillStyle=dark?"#251e32":"#4b616d";g.fillRect(x+1,y+61,62,3);
      g.fillStyle=dark?"#412c44":"#bed5de";g.fillRect(x+1,y+59,62,2);
      g.fillStyle=dark?"#443444":"#4f6574";g.fillRect(x+31,y+3,2,58);
      g.fillStyle=dark?"rgba(66,39,67,.5)":"rgba(31,46,55,.23)";
      g.fillRect(x+1,y+3,62,3+Math.floor(rng()*17));
      if(rng()<.6)g.fillRect(x+9,y+47,13,12);
      if(rng()<.33)g.fillRect(x+45,y+39,10,20);
    }
  }
  const mat=new T.MeshStandardMaterial({map:texture(day,true),emissiveMap:texture(lights,true),
    emissive:0xffffff,emissiveIntensity:0,vertexColors:true,roughness:.39});
  mat.userData.daeguRange=328;
  return mat;
}

const boards=[
  ["#16354e","#f6f4c7"],["#fbeed9","#702b34"],["#c24d38","#ffefc7"],["#246860","#fceccc"],
  ["#634562","#ffcdad"],["#efd297","#5c372e"],["#864038","#ffebc4"],["#f4e7d6","#145c61"],
  ["#232239","#ffb3cd"],["#1d4394","#fcf0c9"],["#663455","#ffda78"],["#c9eded","#265575"],
  ["#f4f5ef","#214f8c"],["#e88a25","#ffffff"]
];
function signAtlas(batch){
  const registered=new Map(),cols=5,rows=20,w=320,h=80;
  let mat,g;
  function paint(text,small,theme){
    const key=text+"/"+small+"/"+theme;
    if(registered.has(key))return registered.get(key);
    const i=registered.size%(cols*rows),x=i%cols*w,y=Math.floor(i/cols)*h;
    if(!i){
      const c=canvas(w*cols,h*rows);g=c.getContext("2d");
      mat=new T.MeshBasicMaterial({map:texture(c),vertexColors:true,toneMapped:false});
      mat.userData.daeguRange=158;
    }
    g.save();g.translate(x,y);
    const [bg,fg]=boards[theme%boards.length];
    g.fillStyle=bg;g.fillRect(0,0,w,h);g.fillStyle=fg;g.strokeStyle=fg;
    g.textAlign="center";g.textBaseline="middle";
    if(theme%3===0){g.lineWidth=1.8;g.strokeRect(9,8,w-18,h-16);}
    g.font=(theme%3===1?'bold 41px "Batang",serif':'bold 45px "Malgun Gothic",sans-serif');
    g.fillText(text,w/2,small?32:42,w-36);
    if(small){
      g.font='bold 13px Arial, "Malgun Gothic", sans-serif';
      g.fillText(small,w/2,61,w-56);
    }
    g.restore();mat.map.needsUpdate=true;
    const value={material:mat,uv:[(x+3)/(cols*w),1-(y+h-3)/(rows*h),(x+w-3)/(cols*w),1-(y+3)/(rows*h)]};
    registered.set(key,value);return value;
  }
  return (text,small,theme,x,y,z,yaw,width,height)=>{
    const {material,uv}=paint(text,small,theme);
    batch.quad(material,x,y,z,yaw,width,height,0xffffff,uv);
  };
}
export const frontAngle={s:0,n:Math.PI,e:Math.PI/2,w:-Math.PI/2};
export function artKit(root,kit){
  const far=districtMeshes(root,{lod:true}),close=districtMeshes(root,{lod:true});
  const stamps=panels(root),glass=windows(),letter=signAtlas(stamps);
  const bulb=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});
  const softBox=new T.BoxGeometry(),ball=new T.IcosahedronGeometry(1,0);
  const steel=new T.MeshStandardMaterial({roughness:.75}),cube=new T.BoxGeometry();
  const geo=new Map();
  const profile=(id,builder)=>{if(!geo.has(id))geo.set(id,builder());return geo.get(id);};
  let ground=0,rand=randomSeed(2569);
  const treeKit=makeTreeBuilder(T,null,{faceted:true,snapshotPart(m){
    const saved=m.position.y;m.position.y+=ground;far.treePart(m);m.position.y=saved;
  },registerCrownLod:registerDistrictLod,rand:()=>rand(),clearance:{meshFits:()=>true,trim:()=>true}});
  const shrub=(x,y,z,size,palette)=>{
    ground=y;rand=randomSeed(1+Math.abs(Math.round(x*127+z*721)));
    treeKit.shrub(x,z,size,palette);
  };
  const tree=(x,z,h,style,palette,spread)=>{
    ground=surfaceAt(x,z)-.039;
    rand=randomSeed(1+Math.abs(Math.round(x*113+z*711)));
    treeKit.grow(x,z,{height:h,style,palette,spread});
  };
  function frame(x,z,yaw=0,base=surfaceAt(x,z)){
    const at=localFrame(x,z,yaw);
    const point=(u,y,v)=>({...at(u,v),y:base+y});
    function box(u,y,v,w,h,d,c,turn=0,pitch=0,roll=0){
      const p=at(u,v);
      close.piece(p.x,y+base,p.z,w,h,d,c,yaw+turn,pitch,roll);
    }
    function mass(u,y,v,w,h,d,c,turn=0){
      const p=at(u,v);
      far.geo(cube,p.x,y+base,p.z,w,h,d,c,yaw+turn,steel);
    }
    function lamp(u,y,v,w,h,d,c,turn=0,round=false){
      const p=at(u,v);
      close.geo(round?ball:softBox,p.x,y+base,p.z,w,h,d,c,yaw+turn,bulb);
    }
    function beam(a,b,r,c){close.beam(point(...a),point(...b),r,c);}
    function pole(u,y,v,r,h,c){
      const p=at(u,v);close.column(p.x,y+base,p.z,r*2,h,r*2,c);
    }
    function panel(u,y,v,w,h,c,n,m,turn=0){
      const p=at(u,v);stamps.quad(glass,p.x,y+base,p.z,yaw+turn,w,h,c,[0,0,n/8,m/8]);
    }
    function sign(u,y,v,w,h,text,small="",theme=0,turn=0){
      const p=at(u,v);letter(text,small,theme,p.x,y+base,p.z,yaw+turn,w,h);
    }
    function shape(g,u,y,v,w,h,d,c,turn=0){
      const p=at(u,v);far.geo(g,p.x,base+y,p.z,w,h,d,c,yaw+turn,steel);
    }
    return {at,base,yaw,point,box,mass,lamp,beam,pole,panel,sign,shape};
  }
  const ready=[];
  function flush(range=345){
    const first=root.children.length;
    far.finish();const farEnd=root.children.length;
    close.finish();const closeEnd=root.children.length;
    stamps.finish();
    const list=root.children.slice(first);
    for(let i=first;i<root.children.length;i++){
      const mesh=root.children[i];
      if(i<farEnd){
        const tree=mesh.geometry.type==="TreeCrownGeometry"||mesh.geometry.type==="TreeLimbGeometry";
        mesh.userData.viewRange=tree?265:range;
      }else if(i<closeEnd)mesh.userData.viewRange=108;
      if(mesh.material===bulb){mesh.castShadow=false;mesh.receiveShadow=false;}
      kit.prepareScenery?.(mesh);ready.push(mesh);
    }
    if(list.length)kit.refreshShadows?.();
    return list;
  }
  function release(list){
    for(const mesh of list){
      root.remove(mesh);
      // Shared profiles, atlases and tree materials stay alive for other tiles.
      if(mesh.isInstancedMesh)mesh.traverse(m=>{if(m.isInstancedMesh)m.dispose();});
      else mesh.geometry.dispose();
    }
  }
  const last=new T.Vector3(Infinity,0,0);
  let scale=0,mode;
  function update(camera,quality,night){
    glass.emissiveIntensity=night*.94;
    bulb.color.setScalar(.88+night*1.24);
    const zoom=Math.max(1,camera.projectionMatrix.elements[5]/1.84);
    const full=mode!==quality||last.distanceToSquared(camera.position)>36||Math.abs(zoom-scale)>.035;
    if(full||ready.length){
      const detail=quality==="low" ? .62 : quality==="medium" ? .82 : 1;
      updateDistrictBatches(root,camera,zoom,detail,full?root.children:ready);
      if(full){last.copy(camera.position);scale=zoom;mode=quality;}
      ready.length=0;
    }
  }
  return {far,close,frame,profile,tree,shrub,flush,release,update,stamps,bulb,glass};
}
