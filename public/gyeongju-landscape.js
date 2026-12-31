import * as T from "three";
import {randomSeed} from "./gyeongju-mesh.js";

// A cylindrical atlas keeps the small wooded spurs and the broken treeline
// off the mesh. Each strip wraps around the valley without a vertical seam.
const stripWidth=2048,stripHeight=96;
function mountainAtlas(){
 const width=stripWidth,rows=stripHeight,mask=width-1,rng=randomSeed(6093);
 const pixels=new Uint8Array(width*rows*3*4);
 function profile(...octaves){
  const values=new Float32Array(width);
  for(const [period,weight] of octaves){
   const knots=Array.from({length:width/period},()=>weight*(rng()*2-1));
   for(let x=0;x<width;x++){
    const i=Math.floor(x/period),t=x/period-i;
    values[x]+=knots[i]+(knots[(i+1)%knots.length]-knots[i])*t*t*(3-2*t);
   }
  }
  return values;
 }
 // Shade, sunlit forest and suspended mist, from the distant ridge inward.
 const palette=[
  [[82,107,132],[117,145,164],[130,153,171]],
  [[65,96,112],[113,144,147],[142,166,170]],
  [[48,82,81],[105,136,108],[138,159,149]]
 ];
 for(const [band,[shade,sun,mist]] of palette.entries()){
  const crest=profile([32,2.2],[8,1.5],[4,.95],[2,.85],[1,1.1]);
  const spur=profile([128,11],[64,7],[16,3],[4,1.5],[1,1]);
  const drift=profile([128,36],[32,8]),fold=profile([128,.19],[32,.11],[16,.08]);
  // Irregular patches of canopy break up the long fall lines of the gullies.
  const canopy=Array.from({length:13},()=>profile([32,.18],[8,.14],[4,.065],[2,.045]));
  for(let y=0;y<rows;y++){
   const t=1-y/(rows-1),haze=Math.min(1,t*t*1.6+.08*t);
   const low=canopy[y>>3],high=canopy[(y>>3)+1],v=(y%8)/8,row=(band*rows+y)*width;
   for(let x=0;x<width;x++){
    // Tributary gullies fan out below the crest. A second set of darker
    // foothills interrupts the valleys before they disappear into mist.
    const below=y<44+spur[x],s=below?1-t-.45:t;
    const patch=low[x]+(high[x]-low[x])*v;
    const u=x+s*drift[x]+patch*9+(below?437:0);
    const i=Math.floor(u),f=u-i;
    const slope=fold[i&mask]*(1-f)+fold[(i+1)&mask]*f;
    const foliage=patch+(rng()-.5)*.21;
    const light=Math.max(0,Math.min(1,(below?.32:.55)+slope+foliage));
    const air=below?haze*.57:Math.min(1,haze+.12);
    const k=(row+x)*4;
    for(let c=0;c<3;c++){
     const ground=shade[c]+(sun[c]-shade[c])*light;
     pixels[k+c]=ground+(mist[c]-ground)*air;
    }
    pixels[k+3]=y<90+crest[x]?255:0;
   }
  }
 }
 const map=new T.DataTexture(pixels,width,rows*3);
 map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
 map.generateMipmaps=true;map.needsUpdate=true;
 return map;
}

// The old town hills started past the camera's far plane. Draw three overlapping
// ridges in one pass, behind the district, without extending the depth range.
export function mountainHorizon(root){
 const rng=randomSeed(821),positions=[],uv=[],indices=[];
 const count=320;
 for(let band=0;band<3;band++){
  const phase=rng()*5,radius=1130-band*80;
  const start=positions.length/3;
  for(let i=0;i<=count;i++){
   const a=i/count*Math.PI*2;
   if(i===count)positions.push(...positions.slice(start*3,start*3+6));
   else{
    const height=radius*(.124-.032*band+.028*Math.sin(5*a+phase)+.018*Math.sin(11*a)+
     .009*Math.cos(25*a+phase)+.003*Math.sin(61*a+phase)+.005*rng());
    const x=Math.sin(a)*radius,z=Math.cos(a)*radius;
    positions.push(x,-22,z,x,(height+22)*1.06-22,z);
   }
   const u=2*i/count,pad=.5/stripHeight;
   uv.push(u,(band+pad)/3,u,(band+1-pad)/3);
   if(!i)continue;
   const k=start+i*2,j=k-2;
   indices.push(j,j+1,k,k,j+1,k+1);
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);
 const material=new T.MeshBasicMaterial({map:mountainAtlas(),alphaTest:.5,side:T.DoubleSide,fog:false,depthWrite:false});
 const hills=new T.Mesh(geometry,material);
 hills.name="경주 분지의 산등성이";hills.renderOrder=91;root.add(hills);
 const day=new T.Color(0xffffff),dark=new T.Color(0x223452);
 return (eye,night,fog)=>{
  hills.position.set(eye.x,-fog*180,eye.z);
  hills.visible=fog<.98;
  material.color.copy(day).lerp(dark,night);
 };
}

// Low tufts with faceted petals. Build in slices, keeping the observatory's
// entrance, fence line and all mapped footpaths clear. One draw for the meadow.
export function* observatoryGarden(root,at,nearest){
 const rng=randomSeed(9451),positions=[],colors=[],indices=[];
 const tint=new T.Color(),green=new T.Color(),center=new T.Color(0xffbb31);
 const petals=[0xff709c,0xffcedd,0xfff4df,0xfa6b88,0xffb45d,0xffe67b];
 function vertex(x,y,z,c,f=1){
  positions.push(x,y,z);colors.push(c.r*f,c.g*f,c.b*f);
 }
 for(let i=0;i<2200;i++){
  if(i%220===0)yield;
  const side=i%2?1:-1,front=i<1450;
  const u=front?3+rng()*17:4+rng()*32;
  const v=front?14.2+Math.sin(u*.46)*.8+rng()**1.4*3.6:-14-rng()*6;
  const x=at.x+side*u,z=at.z+v;
  const path=nearest(x,z);
  if(path&&path.gap<path.width*.5+.33)continue;
  const h=.16+rng()*.34,tip=x+(rng()-.5)*.2;
  const n=positions.length/3;
  green.set(rng()<.45?0x75963a:0x4b7c39);
  vertex(x-.022,-.096,z,green,.42);vertex(x+.022,-.096,z,green,.42);vertex(tip,h,z,green,1.3);
  vertex(x+(rng()-.5)*.39,h*.67,z+.052,green,1.45);
  vertex(x-.068,-.096,z-.056,green,.4);vertex(x+.068,-.096,z+.056,green,.46);
  indices.push(n,n+2,n+1,n+4,n+3,n+5);
  if(rng()<.27)continue;
  const size=.055+rng()*.055,angle=rng()*6.28;
  const palette=front?Math.floor(rng()*4):4+Math.floor(rng()*2);
  tint.set(petals[palette]);
  vertex(tip,h,z,center);
  for(let j=0;j<6;j++){
   const a=j*Math.PI/3+angle,dx=Math.cos(a)*size,dz=Math.sin(a)*size;
   vertex(tip+dx,h+size*.37-dz*.68,z+dz,tint,j%2?.91:1.22);
   indices.push(n+6,n+7+(j+1)%6,n+7+j);
  }
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));geometry.setIndex(indices);
 geometry.computeVertexNormals();geometry.computeBoundingSphere();
 const flowers=new T.Mesh(geometry,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
 flowers.name="첨성대 꽃단지";flowers.matrixAutoUpdate=false;
 flowers.receiveShadow=true;root.add(flowers);
 return flowers;
}
