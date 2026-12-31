// North is -Z. Bearings follow the Jeongdong Observatory panorama and
// Seoul's topographic visitor maps; distances and heights are compressed.
import {skyline} from "./seoul-skyline.js";
const centre={x:21,z:-14};
const radians=Math.PI/180;
const polar=(bearing,radius)=>({x:centre.x+Math.sin(bearing*radians)*radius,
  z:centre.z-Math.cos(bearing*radians)*radius});

const ridges=[
  {bearing:2,span:64,radius:620,day:0x8da4ad,night:0x263748,heights:[4,23,42,46,66,84,72,99,87,68,77,49,35,21,3]},
  {bearing:319,span:52,radius:492,day:0x758e9a,night:0x223344,heights:[4,15,24,29,44,53,50,70,87,77,72,46,32,18,4]},
  {bearing:358,span:37,radius:481,day:0x81969b,night:0x273746,heights:[4,15,26,35,48,55,62,76,69,59,46,34,28,16,3]},
  {bearing:145,span:56,radius:506,day:0x788d88,night:0x223841,heights:[4,13,24,36,45,49,61,69,64,59,54,42,27,14,4]}
];

function gradientTexture(T,size,draw){
  const canvas=document.createElement("canvas");canvas.width=canvas.height=size;
  draw(canvas.getContext("2d"));
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  return texture;
}


function ridgeMesh(T,parent,{bearing,span,radius,heights,day,night}){
  const positions=[],colors=[],indices=[];
  // Preserve all surveyed peaks. Fold the foothills towards the valley
  // and taper both ends below eye level instead of cutting vertical cliffs.
  const last=(heights.length-1)*16;
  const depth=radius>550?1:0;
  for(let i=0;i<=last;i++){
    const j=Math.min(heights.length-2,i>>4),f=i/16-j;
    const angle=bearing-span/2+span*i/last;
    const taper=Math.max(0,1-Math.min(i,last-i)/10);
    const wave=Math.sin(i*.36)+.48*Math.sin(i*.79)+.23*Math.cos(i*2.4);
    const h=heights[j]*(1-f)+heights[j+1]*f+Math.sin(f*Math.PI)*wave*2.8-12*taper;
    const spur=Math.sin(i*.109+2.5)+.45*Math.cos(i*.49);
    // Bend the folds towards the valley. Offset light and shade along
    // each contour instead of stretching a single colour down the face.
    const rows=4;
    for(let row=0;row<=rows;row++){
      const s=row/rows,q=1-s;
      const p=polar(angle+q*(.8+spur*.29),radius-98*q+7*spur*Math.sin(s*Math.PI));
      const y=-38*q*q+h*s-3*q+spur*.10*h*Math.sin(s*Math.PI);
      positions.push(p.x,y,p.z);
      const u=i+q*(11+spur*2.8);
      const fold=.033*Math.sin(u*.24+1.8)+.016*Math.cos(u*.51)+.012*Math.sin(u*1.31);
      const lit=fold*s+depth*.13;
      const mist=q*q*(1+spur*.085);
      colors.push(.71+lit+mist*.89,.93+lit+mist*.66,.93+lit+mist*.72);
      if(i&&row){
        const b=i*(rows+1)+row-1,a=b-rows-1;
        indices.push(a,b,a+1,a+1,b,b+1);
      }
    }
  }
  const geometry=new T.BufferGeometry();geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));geometry.setIndex(indices);
  const material=new T.MeshBasicMaterial({color:day,vertexColors:true,side:T.DoubleSide,fog:false,toneMapped:false});
  parent.add(new T.Mesh(geometry,material));
  return {material,day:new T.Color(day),night:new T.Color(night)};
}

function cityBackdrop(T,parent,sky,{origin,exclusions}={}){
  const buildings=[],roofPieces=[];
  const city=new T.Group();city.name="World-positioned Seoul skyline";
  if(origin){
    city.position.set(origin.x,0,origin.z);
    // The distant towers meet a low, fogged terrain skirt below the playable
    // map. It closes the view under their foundations without adding collision.
    const ground=new T.Mesh(new T.PlaneGeometry(7600,7600),new T.MeshBasicMaterial({color:0x899384}));
    ground.rotation.x=-Math.PI/2;ground.position.set(centre.x,-9,centre.z);
    city.add(ground);
  }
  parent.add(city);
  let seed=78567;
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  function tower(x,z,width,depth,height,color,angle){
    // The low southeast skyline originally filled the blocks now modeled at
    // street level around Seoul Plaza, Hwangudan and the Sogong-dong hotels.
    const footprint=Math.hypot(width,depth)/2,mapX=x+city.position.x+300,mapY=z+city.position.z+225;
    if(mapX+footprint>621&&mapX-footprint<890&&mapY+footprint>182&&mapY-footprint<439)return;
    if(exclusions?.some(({minX,maxX,minY,maxY})=>mapX+footprint>minX&&mapX-footprint<maxX&&
      mapY+footprint>minY&&mapY-footprint<maxY))return;
    buildings.push({x,z,width,depth,height,color,angle});
    if(height>35)roofPieces.push({x,z,y:height+1.2,width:width*.63,depth:depth*.61,height:2.6+rand()*2.1,color,angle});
  }
  // Map metres relative to the camera-independent Seoul origin. Existing
  // near districts always take precedence over distant building bounds.
  const colors=[0x9babb3,0x879ba8,0xa7adb1,0xa4a1a0,0x8d9c9f,0x9da7a6];
  for(const [mx,my,w,d,h,yaw] of skyline){
    const x=mx-300-city.position.x,z=my-225-city.position.z;
    tower(x,z,w,d,h,colors[Math.floor(rand()*colors.length)],yaw);
  }
  const facade=gradientTexture(T,96,ctx=>{
    const light=ctx.createLinearGradient(0,0,0,96);
    light.addColorStop(0,"#f3f6f5");light.addColorStop(.58,"#d6dfe0");light.addColorStop(1,"#b9c3c6");
    ctx.fillStyle=light;ctx.fillRect(0,0,96,96);
    ctx.fillStyle="#899ea8";
    for(let y=7;y<94;y+=6)for(let x=5;x<93;x+=10)ctx.fillRect(x,y,7,3);
    ctx.fillStyle="#d3dadd";
    for(let y=7;y<94;y+=12)for(let x=5;x<93;x+=20)ctx.fillRect(x,y,7,3);
  });
  const glass=new T.MeshBasicMaterial({map:facade,fog:false,toneMapped:false}),roofs=new T.MeshBasicMaterial({fog:false,toneMapped:false});
  const evening=gradientTexture(T,96,ctx=>{
    ctx.fillStyle="#101e33";ctx.fillRect(0,0,96,96);
    for(let y=7;y<94;y+=6)for(let x=5;x<93;x+=10){
      const f=Math.sin(x*813+y*7);
      ctx.fillStyle=f>.61?"#ffcd84":f>.22?"#9dbfda":"#233753";ctx.fillRect(x,y,7,3);
    }
  });
  glass.userData.windows=[facade,evening];
  const unit=new T.BoxGeometry(1,1,1),pose=new T.Object3D();
  // Bake face contrast once, keeping all distant offices in the original batch.
  const tint=[],n=unit.attributes.normal;
  for(let i=0;i<n.count;i++){
    const k=.91-.14*n.getX(i)+.07*n.getZ(i)+.11*n.getY(i);
    tint.push(k,k,k);
  }
  unit.setAttribute("color",new T.Float32BufferAttribute(tint,3));
  glass.vertexColors=roofs.vertexColors=true;
  function batch(parts,material,name){
    const mesh=new T.InstancedMesh(unit,material,parts.length);
    parts.forEach(({x,z,y,width,depth,height,color,angle},i)=>{
      const base=origin&&y==null?13:0;
      pose.position.set(x,y??(height-base)*.5-1,z);pose.scale.set(width,height+base,depth);pose.rotation.y=angle;
      pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);mesh.setColorAt(i,new T.Color(color));
    });
    mesh.name=name;mesh.computeBoundingSphere();city.add(mesh);
  }
  batch(buildings,glass,"Distant Seoul skyline");batch(roofPieces,roofs,"Skyline rooftops");
  const hill=polar(145,506),spire=new T.Group();spire.position.set(hill.x,66,hill.z);
  spire.name="Namsan tower silhouette";sky.add(spire);
  const towerMat=new T.MeshBasicMaterial({color:0x8c999d,fog:false,toneMapped:false});
  for(const [radius,tip,height,y] of [[2.6,1.3,32,16],[4.7,4.7,4.8,32],[1.16,.81,6.3,36],[.55,.29,10,43]]){
    const part=new T.Mesh(new T.CylinderGeometry(tip,radius,height,9),towerMat);part.position.y=y;spire.add(part);
  }
  return [glass,roofs,towerMat];
}

export function addPalaceSky(T,scene,{landscape,cityOrigin,cityExclusions}={}){
  const sky=new T.Group();sky.name="Deoksugung sky and distant Seoul";scene.add(sky);
  const hills=ridges.map(ridge=>ridgeMesh(T,sky,ridge)),city=cityBackdrop(T,landscape??sky,sky,{origin:cityOrigin,exclusions:cityExclusions});

  const cityDay=[new T.Color(0xffffff),new T.Color(0xd5dde2),new T.Color(0x8c999d)];
  const cityNight=[new T.Color(0x596a7c),new T.Color(0x536479),new T.Color(0x566673)];
  const cloudDay=new T.Color(0xffffff);
  return function update(now,night,{cloud=.13,fog=0,twilight=0,haze}={}){
    for(const {material,day,night:dark} of hills){
      material.color.copy(day).lerp(dark,night);
      if(haze)material.color.lerp(haze,fog*.83+cloud*.17);
    }
    for(let i=0;i<city.length;i++){
      city[i].color.copy(cityDay[i]).lerp(cityNight[i],night);
      if(haze)city[i].color.lerp(haze,fog*.85+cloud*.13);
    }
    const lit=night+twilight*.32>.44;
    city[0].map=city[0].userData.windows[Number(lit)];
    if(lit)city[0].color.lerp(cloudDay,.57);
  };
}
