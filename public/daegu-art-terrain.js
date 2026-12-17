import * as T from "three";
import {transitStops} from "./daegu-transit.js";
import {stage,cableBase,cableTop} from "./daegu-sites.js";
import {paintOutdoors,bankCanopies} from "./daegu-outdoors.js";
import {paintRail} from "./daegu-rail-details.js";
import {paintCulture} from "./daegu-culture.js";
import {paintStreets} from "./daegu-districts.js";
import {grade} from "./daegu-grade.js";
import {paintDistrict,downtown,pavingJoints} from "./daegu-paving.js";
import {SIZE} from "./daegu-art-grid.js";
import {distantCrown} from "./lowpoly-trees.js";
import {randomSeed} from "./gyeongju-mesh.js";
import {pondWater,tickWater} from "./water-shader.js";

const wet=p=>p.kind==="lake"||p.kind==="river";
const rect=p=>[{x:p.x-p.w/2,z:p.z-p.d/2},{x:p.x+p.w/2,z:p.z-p.d/2},
  {x:p.x+p.w/2,z:p.z+p.d/2},{x:p.x-p.w/2,z:p.z+p.d/2}];
function canvas(size){
  const cv=document.createElement("canvas");cv.width=cv.height=size;return cv;
}
function swatch(color,kind){
  const cv=canvas(128),g=cv.getContext("2d");
  const rng=randomSeed(947),image=g.createImageData(128,128),rgb=new T.Color(color).convertLinearToSRGB();
  for(let i=0;i<image.data.length;i+=4){
    const grain=(rng()-.5)*(kind==="grass"?27:14),data=image.data;
    data[i]=rgb.r*255+grain;data[i+1]=rgb.g*255+grain;data[i+2]=rgb.b*255+grain;data[i+3]=255;
  }
  g.putImageData(image,0,0);
  if(kind==="pavers"||kind==="timber"){
    g.strokeStyle=kind==="pavers"?"rgba(83,69,60,.39)":"rgba(77,54,36,.5)";
    g.beginPath();g.lineWidth=1;
    for(let j=.5;j<128;j+=kind==="pavers"?8:4){
      g.moveTo(0,j);g.lineTo(128,j);
      if(kind==="pavers"){g.moveTo(j,0);g.lineTo(j,128);}
    }
    g.stroke();
  }
  return cv;
}

function tileset(){
  return {grass:swatch(0xa4b678,"grass"),forest:swatch(0x678956,"grass"),walk:swatch(0xc9bcae,"pavers"),street:swatch(0x62686e,"road"),
    trail:swatch(0xc39b72,"timber"),park:swatch(0x86ae65,"grass"),plaza:swatch(0xc9bba8,"pavers")};
}

// Roads, curbs, zebra crossings and lane markings are rasterised onto the
// ground itself. There is no second planar mesh to sink, flicker or float.
function pavement(tile,px,samples){
  const cv=canvas(px),g=cv.getContext("2d"),scale=px/SIZE,close=scale>=4;
  const u=tile.x-SIZE/2,v=tile.z-SIZE/2;
  const paint=(name,fallback)=>close?g.createPattern(samples[name],"repeat"):fallback;
  const paving=paint("walk","#c9bcae"),wood=paint("trail","#c39b72");
  const asphalt=paint("street","#60666c"),park=paint("park","#86ae65");
  const centre=Math.abs(tile.x)<510&&Math.abs(tile.z)<620;
  const forest=grade(tile.x,tile.z)>62&&tile.lots.length<6;
  const urban=centre||tile.lots.length>=11||tile.parks.some(p=>p.name==="동대구역 광장");
  g.fillStyle=urban?paint("plaza","#c9bba8"):forest?paint("forest","#678956"):paint("grass","#a4b678");g.fillRect(0,0,px,px);
  g.lineJoin="round";g.lineCap="round";
  function boundary(p){
    const pts=p.points?.length?p.points:rect(p);
    g.beginPath();g.moveTo((pts[0].x-u)*scale,(pts[0].z-v)*scale);
    for(let i=1;i<pts.length;i++)g.lineTo((pts[i].x-u)*scale,(pts[i].z-v)*scale);
    g.closePath();
  }
  for(const p of tile.parks){
    if(wet(p))continue;
    boundary(p);
    g.fillStyle=p.kind==="plaza"?paving:p.kind==="hill"?paint("forest","#678956"):park;g.fill();
  }
  let water=false;
  for(const p of tile.parks){
    if(!wet(p))continue;
    water=true;
    boundary(p);g.strokeStyle=p.kind==="lake"?wood:"#96a176";
    g.lineWidth=(p.kind==="lake"?6.1:4.6)*scale;g.stroke();
    // A continuous cutout in the bank allows the shared reflective water
    // material below to follow surveyed bends and islands, even at low LOD.
    g.globalCompositeOperation="destination-out";
    g.fillStyle="#000";g.fill();g.globalCompositeOperation="source-over";
  }
  function line(l,width,color,offset=0,start=0,end=l.len){
    const {a,dx,dz,len}=l;
    const x=(a.x-u+offset*dz/len)*scale,z=(a.z-v-offset*dx/len)*scale;
    const step=scale/len;
    g.beginPath();g.moveTo(x+dx*step*start,z+dz*step*start);g.lineTo(x+dx*step*end,z+dz*step*end);
    g.lineWidth=width*scale;g.strokeStyle=color;g.stroke();
  }
  const roads=tile.roads;
  for(const l of roads){
    const type=l.road.kind;
    if(type==="street")line(l,l.width,paving);
    else if(type!=="walk")line(l,l.width,type==="trail"?wood:"#b3afa4");
  }
  for(const l of roads){
    const {width,road}=l;
    if(road.kind!=="street")continue;
    line(l,Math.max(width*.65,width-4.4),asphalt);
  }
  if(scale>=1.5){
    g.lineCap="butt";
    for(const l of roads){
      const {width,road,len}=l;
      if(road.kind!=="street"||width<5)continue;
      const h=Math.max(width*.65,width-4.4)*.5;
      for(const s of [-1,1]){
        if(close)line(l,.103,"#e7e5d9",s*(h-.226));
        if(h>=3.4)line(l,.099,"#ffc858",s*.092);
        if(h>5&&close){
          g.setLineDash([2.58*scale,4.07*scale]);g.lineDashOffset=-l.start*scale;
          line(l,.137,"#f8f4de",s*h*.53);g.setLineDash([]);
        }
      }
      if(close&&len>14){
        for(const [place,draw] of [[4.3,l.first],[len-4.3,l.last]]){
          if(draw)for(let i=-Math.floor(h/.85)+1;i<h/.85;i++)line(l,.421,"#efedde",i*.85,place-1.36,place+1.36);
        }
      }
    }
    g.lineCap="round";
  }
  for(const l of roads){
    if(l.road.kind!=="walk")continue;
    line(l,l.width,paving);
    if(l.width<5||scale<1.5)continue;
    if(l.first||l.last){
      const h=l.width*.25;
      if(l.first)line(l,l.width,"#b7745b",0,0,Math.min(l.len,h));
      if(l.last)line(l,l.width,"#b7745b",0,Math.max(0,l.len-h),l.len);
    }
    line(l,.65,"#777875");
    for(const s of [-1,1])line(l,.10,"#e4b64e",s*.43);
  }
  // The plaza bridges the vehicle lanes below the station entrance.
  for(const p of tile.parks)if(p.name==="동대구역 광장"){
    boundary({...p,w:128,d:49});g.fillStyle=paving;g.fill();
  }
  paintDistrict(g,tile,u,v,scale);
  paintOutdoors(g,tile,u,v,scale);
  paintRail(g,tile,u,v,scale);
  paintCulture(g,tile,u,v,scale);
  paintStreets(g,tile,u,v,scale);
  // Bake shelter paving into the ground, so it follows the road grade.
  for(const q of transitStops){
    if(q.kind!=="bus"||Math.abs(tile.x-q.x)>SIZE/2+6||Math.abs(tile.z-q.z)>SIZE/2+6)continue;
    g.save();g.translate((q.x-u)*scale,(q.z-v)*scale);g.rotate((90+q.heading)*Math.PI/180);
    g.fillStyle=paving;g.fillRect(-4*scale,-1.75*scale,8*scale,3.33*scale);
    g.scale(scale,scale);
    g.fillStyle="#dcb541";g.fillRect(-3.55,1.196,7.1,.221);
    g.fillStyle="#938878";
    for(let i=-4;i<=4;i++)g.fillRect(i*.8,-1.75,.038,2.8);
    g.restore();
  }
  if(Math.hypot(tile.x-stage.x,tile.z-stage.z)<SIZE){
    g.save();g.translate((stage.x-u)*scale,(stage.z-v)*scale);g.rotate(-stage.yaw);g.scale(scale,scale);
    const colors=["#728fb6","#70acaa","#ce885d","#c9ad63","#b96674","#8583a6"];
    for(let j=-5;j<=5;j++)for(let i=-6;i<=6;i++){
      if(Math.hypot(i,j)>5.8)continue;
      g.fillStyle=colors[((i+7)*7+(j+5)*11)%6];g.fillRect(i*.92-.46,j*.82-.41,.915,.815);
    }
    g.restore();
  }
  const map=new T.CanvasTexture(cv);
  map.anisotropy=close?8:2;map.colorSpace=T.SRGBColorSpace;
  return {water,map};
}

function terrain(tile,step){
  const n=SIZE/step,s=n+1,count=s*s,worldU=tile.x-SIZE*.5,worldV=tile.z-SIZE*.5;
  const pos=new Float32Array((count+4*n)*3),uv=new Float32Array((count+4*n)*2),idx=[];
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const x=worldU+i*step,z=worldV+j*step,a=j*s+i;
    pos[a*3]=x;pos[a*3+1]=grade(x,z);pos[a*3+2]=z;
    uv[a*2]=i/n;uv[a*2+1]=1-j/n;
    if(i<n&&j<n)idx.push(a,a+s,a+s+1,a,a+s+1,a+1);
  }
  // Skirts cover only the differences between adjacent levels. Pixel and
  // mesh detail can change independently without hairline cracks.
  const ring=[];
  for(let i=0;i<n;i++)ring.push(i);
  for(let i=0;i<n;i++)ring.push(i*s+n);
  for(let i=0;i<n;i++)ring.push(count-1-i);
  for(let i=0;i<n;i++)ring.push((n-i)*s);
  for(let i=0;i<ring.length;i++){
    const next=(i+1)%ring.length,a=ring[i],b=ring[next],c=count+i,d=count+next;
    for(let j=0;j<3;j++)pos[c*3+j]=pos[a*3+j]-(j===1?Math.max(3,step*.58):0);
    uv[2*c]=uv[2*a];uv[2*c+1]=uv[2*a+1];
    idx.push(a,b,c,c,b,d);
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.BufferAttribute(pos,3));
  g.setAttribute("uv",new T.BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  const normal=g.attributes.normal;
  // Skirt normals must not darken the horizontal seams between ground tiles.
  for(const a of ring)normal.setXYZ(a,0,1,0);
  g.computeBoundingSphere();
  return g;
}

const scales={high:[1152,288,96,48],medium:[864,216,72,36],low:[576,144,72,36]};
export function terrainTiles(parent,kit){
  const samples=tileset(),wetMaterial=pondWater(T),waterMats=[wetMaterial];
  const active=new Map(),todo=[];
  const canopy=distantCrown(T),leaf=new T.MeshStandardMaterial({roughness:1,flatShading:true,vertexColors:true});
  // Uninhabited ridges and large parks seen across the lake and from the lift.
  // Skip streets, structures and shorelines. Near trees have their own meshes.
  function grove(tile,m){
    const park=tile.parks.find(p=>p.kind==="hill"||p.kind==="park");
    const bank=bankCanopies(tile);
    if(!bank?.length&&!park&&(tile.lots.length>=6||grade(tile.x,tile.z)<62))return;
    const rng=randomSeed(Math.abs(tile.key)+918),obj=new T.Object3D(),tint=new T.Color();
    const trees=new T.InstancedMesh(canopy,leaf,bank?.length||96);
    let n=0;
    // Opposite-bank silhouettes use the very same tree anchors as the
    // nearby meshes. No random background trees on the deck or in water.
    if(bank?.length)for(const {x,z} of bank){
      obj.position.set(x,grade(x,z)+2.21,z);
      obj.rotation.y=rng()*6;
      obj.scale.set(2.7,3.1+rng()*1.1,2.7);obj.updateMatrix();
      trees.setMatrixAt(n,obj.matrix);
      trees.setColorAt(n++,tint.setHSL(.239+rng()*.081,.39,.135+rng()*.114));
    }else for(let i=0;i<96;i++){
      const x=tile.x+(rng()-.5)*SIZE,z=tile.z+(rng()-.5)*SIZE;
      if(park&&(Math.abs(x-park.x)>park.w*.5||Math.abs(z-park.z)>park.d*.5))continue;
      const t=(x-cableBase.x)/(cableTop.x-cableBase.x);
      if(t>-.03&&t<1.03&&Math.abs(z-cableBase.z-t*(cableTop.z-cableBase.z))<10)continue;
      if(tile.walls.some(({b})=>Math.hypot(x-b.x,z-b.z)<Math.hypot(b.w,b.d)/2+4))continue;
      if(tile.parks.some(p=>wet(p)&&p.has(x,z)))continue;
      if(tile.roads.some(l=>{
        const u=Math.max(0,Math.min(1,((x-l.a.x)*l.dx+(z-l.a.z)*l.dz)/(l.len*l.len)));
        return (x-l.a.x-u*l.dx)**2+(z-l.a.z-u*l.dz)**2<(l.width/2+3)**2;
      }))continue;
      const r=2.8+rng()*2.9;
      obj.position.set(x,grade(x,z)+r*.42,z);
      obj.rotation.y=rng()*6;
      obj.scale.set(r,r*(1+rng()*.59),r);obj.updateMatrix();
      trees.setMatrixAt(n,obj.matrix);
      trees.setColorAt(n++,tint.setHSL(.24+rng()*.11,.33+rng()*.22,.091+rng()*.117));
    }
    trees.count=n;
    if(n){trees.computeBoundingSphere();m.userData.grove=trees;m.add(trees);}
  }
  function release(tile){
    const m=active.get(tile.key);if(!m)return;
    m.removeFromParent();m.userData.grove?.dispose();m.geometry.dispose();m.material.map.dispose();m.material.dispose();
    active.delete(tile.key);
  }
  function publish(tile,level,mode){
    const px=scales[mode][level];
    const {map,water}=pavement(tile,px,samples);
    const g=terrain(tile,[3,6,12,24][level]);
    const mat=new T.MeshStandardMaterial({map,roughness:.94,alphaTest:.5,side:T.DoubleSide});
    if(level===0&&downtown(tile))mat.onBeforeCompile=pavingJoints;
    const m=new T.Mesh(g,mat);m.matrixAutoUpdate=false;m.receiveShadow=true;
    m.userData.terrainDetail=px;
    if(level>=2)grove(tile,m);
    if(water){
      const lake=new T.Mesh(g,wetMaterial);lake.position.y=-.13;
      m.add(lake);
    }
    release(tile);
    active.set(tile.key,m);parent.add(m);
  }
  function plan(tiles,mode){
    const keep=new Set(tiles.map(t=>t.key));
    for(const key of active.keys())if(!keep.has(key))release({key});
    todo.length=0;
    for(const tile of tiles){
      const d=tile.distance;
      const level=d<42**2?0:d<181**2?1:d<432**2?2:3;
      const m=active.get(tile.key),px=scales[mode][level];
      if(m?.userData.terrainDetail!==px)todo.push({tile,level,mode,priority:!m&&d<195**2?0:1});
    }
    todo.sort((a,b)=>a.priority-b.priority||a.tile.distance-b.tile.distance);
  }
  function update(time,night){
    tickWater(waterMats,time,night);
    const stop=performance.now()+2.4;
    while(todo.length){
      const {tile,level,mode}=todo[0];
      if(tile.distance>23**2&&performance.now()>=stop)break;
      todo.shift();publish(tile,level,mode);
    }
  }
  return {plan,update,ready:tile=>active.has(tile.key)};
}
