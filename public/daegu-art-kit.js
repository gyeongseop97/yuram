import {weatherFinish} from "./street-finish.js";
import * as T from "three";
import {sheen} from "./finish.js";
import {drawSymbol,signSymbol} from "./sign-symbols.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {roads} from "./daegu-layout.js";
import {createDaeguRoadClearance} from "./daegu-road-clearance.js";
import {deckAbove} from "./daegu-overpass.js";
import {bindProp} from "./daegu-breakables.js";
import {roadsideProp} from "./daegu-obstacles.js";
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
  // 창유리(푸른 기가 도는 자리)에는 그날의 하늘이 비친다. 창틀은 그대로 둔다.
  sheen(mat,{front:.22,ripple:.04,gloss:.14,depth:.86,
    mask:"sheenMask=smoothstep(.05,.11,sampledDiffuseColor.b-sampledDiffuseColor.r);"});
  return mat;
}

const boards=[
  ["#16354e","#f6f4c7"],["#fbeed9","#702b34"],["#c24d38","#ffefc7"],["#246860","#fceccc"],
  ["#634562","#ffcdad"],["#efd297","#5c372e"],["#864038","#ffebc4"],["#f4e7d6","#145c61"],
  ["#232239","#ffb3cd"],["#1d4394","#fcf0c9"],["#663455","#ffda78"],["#c9eded","#265575"],
  ["#f4f5ef","#214f8c"],["#e88a25","#ffffff"],["#252531","#fffef5"],["#15171d","#ffffff"]
];
// Keep lettering at physical proportions. A station pylon uses a tall cell,
// while long shop names share a row with other boards in one district sheet.
function signAtlas(batch,atlases){
  const registered=new Map(),size=1536,gutter=5;
  let mat,g,x=0,y=0,row=0;
  function paint(text,small,theme,ratio){
    const upright=ratio<.78;
    const aspect=upright?Math.max(.125,Math.round(ratio*32)/32):
      Math.min(16,Math.round(ratio*4)/4);
    const key=[text,small,theme,aspect].join("|");
    if(registered.has(key))return registered.get(key);
    const h=Math.min(upright?448:112,Math.ceil(544/aspect));
    const w=Math.round(h*aspect);
    const sw=w+2*gutter,sh=h+2*gutter;
    if(x+sw>size){x=0;y+=row;row=0;}
    if(!mat||y+sh>size){
      x=0;y=0;row=0;
      const c=canvas(size,size);g=c.getContext("2d");
      mat=new T.MeshBasicMaterial({map:texture(c),vertexColors:true,toneMapped:false});
      mat.userData.daeguRange=158;
      atlases.push(mat);
    }
    const [bg,fg]=boards[theme%boards.length];
    g.save();g.translate(x+gutter,y+gutter);
    g.fillStyle=bg;g.fillRect(-gutter,-gutter,sw,sh);
    g.beginPath();g.rect(0,0,w,h);g.clip();
    const label=String(text).trim(),icon=signSymbol(label);
    const metro=upright&&/역$/.test(label);
    const transit=metro||/역$|지하철|승강장|택시|정류장|주차장|출구|버스/.test(label);
    const historical=/성당|한옥|약령시|고택|서원|한방/.test(label);
    const frame=historical||!transit&&theme%4===0;
    const bevel=g.createLinearGradient(0,0,0,h);
    for(const [at,col] of [[0,"#ffffff45"],[.04,"#ffffff15"],[.41,"#ffffff02"],[.95,"#0000000c"],[1,"#00000032"]])bevel.addColorStop(at,col);
    g.fillStyle=bevel;g.fillRect(0,0,w,h);
    if(frame){
      g.strokeStyle=fg;g.lineWidth=1.8;g.strokeRect(7,7,w-14,h-14);
      if(historical){g.lineWidth=.85;g.strokeRect(11,11,w-22,h-22);}
    }
    const sans='"Yuram Sign","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    function line(s,cx,cy,max,em,ink=fg,family=sans,relief=false){
      if(!s||max<2)return;
      g.font='700 '+em+'px '+family;
      const shrink=Math.min(1,max/Math.max(1,g.measureText(s).width));
      const fs=em*shrink;
      g.font='700 '+fs+'px '+family;g.textAlign="center";g.textBaseline="alphabetic";
      const m=g.measureText(s),base=cy+((m.actualBoundingBoxAscent??fs*.73)-(m.actualBoundingBoxDescent??fs*.13))*.5;
      if(relief){g.fillStyle="#00000050";g.fillText(s,cx+.45,base+Math.min(2,fs*.047));}
      g.fillStyle=ink;g.fillText(s,cx,base);
    }
    if(theme===14&&upright){
      const rows=["동성로","대구 28","예술","ㄷ ㅅ ㄹ","광장","동성","ART","우리","28","거리","스퀘어","문화","D S R","축제","소리","대구"];
      const step=h/rows.length;
      for(let i=0;i<rows.length;i++)line(rows[(i+label.length)%rows.length],w*.5,step*(i+.5),w*.99,step*1.06);
    }else if(upright){
      const pad=metro?w*.84:14,foot=small?w*1.12:12;
      if(metro){
        g.fillStyle="#f6bd39";g.fillRect(0,0,w,pad);
        drawSymbol(g,"tram-front",w/2,pad/2,w*.66,"#172e4a");
      }
      const chars=Array.from(label.replace(/\s/g,"")),step=(h-pad-foot)/Math.max(chars.length,1);
      chars.forEach((c,j)=>line(c,w/2,pad+(j+.5)*step,w*.76,Math.min(w*.75,step*.87)));
      if(small){
        line(small,w/2,h-foot*.63,w*.85,w*.71);
        if(metro)line("EXIT",w/2,h-foot*.22,w*.72,w*.25);
      }
    }else{
      const badge=icon&&aspect>3.1&&label!=="서문시장"&&!historical&&label.length<aspect*1.96;
      const left=badge?h*.98:0,cx=(w+left)/2,space=w-left-(frame?36:22);
      if(badge){
        g.fillStyle=fg;g.beginPath();g.arc(h*.58,h*.49,h*.326,0,Math.PI*2);g.fill();
        drawSymbol(g,icon,h*.58,h*.49,h*.433,bg);
      }
      const sub=small&&aspect>=1.8;
      line(label,cx,h*(sub?.365:.49),space,h*(sub?.495:.628),fg,
        historical?'"Batang","AppleMyungjo",serif':sans,true);
      if(sub)line(small,cx,h*.776,space*.96,h*.207);
      if(transit){g.fillStyle="#f6bd39";g.fillRect(0,h*.95,w,h*.05);}
    }
    g.restore();mat.map.needsUpdate=true;
    const value={material:mat,uv:[(x+gutter)/size,1-(y+gutter+h)/size,(x+gutter+w)/size,1-(y+gutter)/size]};
    x+=sw;row=Math.max(row,sh);registered.set(key,value);return value;
  }
  return (text,small,theme,x,y,z,yaw,width,height)=>{
    if(!text||!(width>0&&height>0))return;
    const {material,uv}=paint(text,small,theme,width/height);
    batch.quad(material,x,y,z,yaw,width,height,0xffffff,uv);
  };
}
export const frontAngle={s:0,n:Math.PI,e:Math.PI/2,w:-Math.PI/2};
export function artKit(root,kit){
  const far=districtMeshes(root,{lod:true}),close=districtMeshes(root,{lod:true});
  function breakable(kind,x,z,y,r,h,build){
    const p=roadsideProp(kind,x,z,y,r,h);
    const bind=(mesh,i)=>bindProp(p,mesh,i);
    return far.bindInstances(bind,()=>close.bindInstances(bind,build));
  }
  const stamps=panels(root),glass=windows(),atlases=[],letter=signAtlas(stamps,atlases);
  const bulb=new T.MeshBasicMaterial({color:0xffffff,toneMapped:false});
  const softBox=new T.BoxGeometry(),ball=new T.IcosahedronGeometry(1,0);
  const steel=new T.MeshStandardMaterial({roughness:.75}),cube=new T.BoxGeometry();
  weatherFinish(steel,false);
  const geo=new Map();
  const profile=(id,builder)=>{if(!geo.has(id))geo.set(id,builder());return geo.get(id);};
  const lanes=createDaeguRoadClearance(roads);
  let ground=0,rand=randomSeed(2569);
  const treeKit=makeTreeBuilder(T,null,{faceted:true,onDeciduous:(x,z,h)=>kit.crowns?.add(x,z,h,ground),snapshotPart(m){
    const saved=m.position.y;m.position.y+=ground;far.treePart(m);m.position.y=saved;
  },registerCrownLod:registerDistrictLod,rand:()=>rand(),clearance:{meshFits:()=>true,trim:()=>true}});
  const shrub=(x,y,z,size,palette)=>{
    if(!lanes.isClear(x,z,size*1.25))return;
    ground=y;rand=randomSeed(1+Math.abs(Math.round(x*127+z*721)));
    treeKit.shrub(x,z,size,palette);
  };
  const tree=(x,z,h,style,palette,spread=h*.62)=>{
    // The same final check covers handmade gardens, medians and the
    // streamed street rows. Keep low crowns narrow at a kerb while taller
    // trees can shade the road above the vehicles.
    if(!lanes.plantingFits(x,z))return;
    if(x< -6000&&!lanes.isClear(x,z,3.5,{accept:r=>r.tunnel}))return;
    const edge=lanes.nearest(x,z,0,{range:spread});
    if(edge){
      // A tall canopy can still meet a rising ramp. The limits below
      // include the branch lengths and crown lobes in lowpoly-trees.
      const deck=edge.road.bridge||deckAbove(x,z,spread);
      // Keep successive crown tiers connected at narrow sites. Squeezing
      // the cone horizontally alone leaves the top clusters suspended.
      if(edge.clearance<h*.44&&style!=="column"&&style!=="ball")style="column";
      const reach=style==="column"?.44:style==="cone"?.8:
        style==="branchy"?(deck||h<8?.98:.52):deck||h<6.7?.78:.36;
      spread=Math.min(spread,edge.clearance/reach);
      if(style==="column")h=Math.min(h,spread*2.1);
    }
    ground=surfaceAt(x,z)-.039;
    rand=randomSeed(1+Math.abs(Math.round(x*113+z*711)));
    breakable("tree",x,z,ground,h*(style==="column"?.028:style==="cone"?.035:.04),h*.55,
      ()=>treeKit.grow(x,z,{height:h,style,palette,spread}));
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
    function lampPost(u,h,build){
      const p=at(u,0);
      return breakable("lamp",p.x,p.z,base,.11,h,build);
    }
    return {lampPost,at,base,yaw,point,box,mass,lamp,beam,pole,panel,sign,shape};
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
    glass.emissiveIntensity=night*1.52;
    for(const m of atlases)m.color.setScalar(1+night*.88);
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
