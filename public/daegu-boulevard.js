import * as T from "three";
import {surfaceAt} from "./daegu-art-grid.js";
import {insideParcel} from "./daegu-parcels.js";
import {businessStreet,workshop} from "./daegu-districts.js";
import {shopfront} from "./daegu-shopfront.js";

const walls=[0xccc7bf,0xb7aaa1,0xa57561,0x988582,0xd8c8ad,0xd4d5cf,0xe7e0d5,0x93a0a1,0xacb7be,0xd3c7bd];
const outlines=new WeakMap();
function outline(b){
  let data=outlines.get(b);
  if(data)return data;
  const points=b.points.slice();
  const contour=points.map(p=>new T.Vector2(p.x,p.z));
  if(T.ShapeUtils.isClockWise(contour)){points.reverse();contour.reverse();}
  const indices=T.ShapeUtils.triangulateShape(contour,[]).flat().reverse();
  const base=surfaceAt(b.x,b.z),top=base+b.h;
  const bottom=Math.min(base,...points.map(p=>surfaceAt(p.x,p.z)))-.36;
  data={points,indices,base,top,bottom};
  outlines.set(b,data);
  return data;
}

// Use identical walls at both viewing distances. Never fill in a recess
// with the oriented bounding box when the detailed storeys stream out.
export function shellFaces(b,face){
  const {points,indices,top,bottom}=outline(b);
  const color=walls[b.footprint%walls.length];
  face(points.map(p=>[p.x,top,p.z]),indices,0x989892,0,0);
  for(let i=0;i<points.length;i++){
    const a=points[i],q=points[(i+1)%points.length];
    const w=Math.hypot(q.x-a.x,q.z-a.z);
    if(w<.001)continue;
    face([[q.x,bottom,q.z],[a.x,bottom,a.z],[a.x,top,a.z],[q.x,top,q.z]],
      [0,1,2,0,2,3],color,w,b.h);
  }
}
export function distantParcels(lots,mat){
  const pos=[],rgb=[],uv=[],idx=[],color=new T.Color();
  function quad(vertices,indices,tint,w,h){
    const start=pos.length/3;
    color.set(tint);
    for(const [x,y,z] of vertices){
      pos.push(x,y,z);
      rgb.push(color.r,color.g,color.b);
      if(!w)uv.push(.003,.003);
    }
    if(w){
      const u=Math.max(1,Math.round(w/2.8))*.125,v=Math.max(1,Math.round(h/3.2))*.125;
      uv.push(0,-v,u,-v,u,0,0,0);
    }
    for(const i of indices)idx.push(i+start);
  }
  for(const b of lots)if(b.points)shellFaces(b,quad);
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  g.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
  const mesh=new T.Mesh(g,mat);mesh.matrixAutoUpdate=false;
  return mesh;
}

function obstructed(tile,b,x,z){
  for(const o of tile.walls){
    if(o.b===b)continue;
    const dx=x-o.b.x,dz=z-o.b.z;
    if(Math.abs(dx*o.c-dz*o.s)>o.b.w/2+.05||Math.abs(dx*o.s+dz*o.c)>o.b.d/2+.05)continue;
    if(!o.b.points||insideParcel(x,z,o.b,.04))return true;
  }
  return false;
}

// Find the street seen by this edge, not the one nearest the parcel centre.
// The other side of a party wall must not receive an awning or projecting sign.
function frontage(grid,b,x,z,nx,nz){
  const tile=grid.at(x,z);
  if(obstructed(tile,b,x+nx*.43,z+nz*.43))return 0;
  let best=18,retail=1;
  for(const l of tile.roads){
    if(l.road.kind==="trail")continue;
    const u=x-l.a.x,v=z-l.a.z;
    const t=Math.max(0,Math.min(1,(u*l.dx+v*l.dz)/(l.len*l.len)));
    const dx=t*l.dx-u,dz=t*l.dz-v;
    const dot=dx*nx+dz*nz,d2=dx*dx+dz*dz;
    if(dot<.42||dot*dot<.31*d2)continue;
    const gap=Math.sqrt(d2)-l.width*.5;
    if(gap>best)continue;
    best=gap;
    retail=gap<9&&/^동성로/.test(l.road.name)?3:gap<6?2:1;
  }
  // The electric suppliers also face a narrow service alley absent from
  // the roads feed. Use the local lane axis, keeping party walls closed.
  if(Math.abs(z+530)<77&&Math.abs(x-398)<87){
    const toAlley=393.4-.17*(z+530)-x;
    if((Math.abs(toAlley)<25&&toAlley*nx>1.1)||best<=16)retail=2;
  }
  if(retail>1&&(insideParcel(x+nx*1.14,z+nz*1.14,b)||obstructed(tile,b,x+nx*1.14,z+nz*1.14)))return 1;
  return retail;
}

export function parcelBuilding(k,b,grid,mode){
  const {points,base}=outline(b);
  shellFaces(b,(v,i,c)=>k.far.face(v,i,c));
  const core=Math.abs(b.x)<220&&b.z> -208&&b.z<236||businessStreet(b.x,b.z);
  const small=mode==="low";
  for(let i=0;i<points.length;i++){
    const a=points[i],q=points[(i+1)%points.length];
    const dx=q.x-a.x,dz=q.z-a.z,w=Math.hypot(dx,dz);
    if(w<1.32)continue;
    const nx=dz/w,nz=-dx/w,yaw=Math.atan2(nx,nz);
    const rise=Math.abs(surfaceAt(a.x,a.z)-surfaceAt(q.x,q.z));
    const count=Math.max(Math.ceil(w/31),Math.min(Math.floor(w/5),Math.ceil(rise/.54)));
    for(let j=0;j<count;j++){
      const t=(j+.5)/count,x=a.x+dx*t,z=a.z+dz*t,span=w/count;
      const type=frontage(grid,b,x,z,nx,nz);
      if(!type)continue;
      const electronics=b.footprint===10419&&nx<-.62&&x<414||
        Math.abs(x-398)<76&&Math.abs(z+530)<69&&type>=2&&b.h<16;
      if(electronics&&span>=3.3&&b.h>=4.3&&
         !obstructed(grid.at(x,z),b,x+nx*.92,z+nz*.92)){
        const shop=k.frame(x,z,yaw);
        workshop(shop,span,b.h+base-shop.base,b.footprint+i+j);
        continue;
      }
      const n=Math.abs(b.footprint*137+i*17+j),f=k.frame(x,z,yaw,base);
      if(span>=2.8&&b.h>=3.55&&(type===3||type===2&&(core||(!small&&b.kind!=="office"&&n%2)))){
        // Storeys share the roof line, while thresholds step down with
        // the pavement. Back the raised edge of each bay with a stone sill.
        const grade=surfaceAt(x,z),height=b.h+base-grade;
        if(height<3.25)continue;
        const door=k.frame(x,z,yaw,grade);
        const sill=Math.max(.09,grade-Math.min(surfaceAt(x-dx/count*.5,z-dz/count*.5),
          surfaceAt(x+dx/count*.5,z+dz/count*.5))+.064);
        door.mass(0,-sill/2,.064,span-.02,sill+.02,.138,0x726965);
        shopfront(k,{...b,h:height},door,span,n,type===3||core&&!small);
      }else if(b.h>3){
        const rows=Math.max(1,Math.round(b.h/3.32)),cols=Math.max(1,Math.round(span/2.46));
        f.panel(0,b.h*.515,.024,span-.67,b.h-1.17,n%2?0xa7bdc3:0xb6b7bd,cols,rows);
        if(core&&!small){
          f.mass(0,b.h-.137,.045,span-.02,.229,.123,0xb4b1ad);
          if(span>4)f.mass(0,.33,.039,span-.06,.66,.084,0x756e6a);
        }
      }
    }
  }
  if(b.h>7&&core&&!small&&insideParcel(b.x,b.z,b)&&
     [[-1,-1],[1,-1],[1,1],[-1,1]].every(([u,v])=>insideParcel(b.x+u*1.65,b.z+v*1.65,b))){
    const f=k.frame(b.x,b.z,b.yaw,base);
    f.mass(0,b.h+.67,0,2.62,1.34,1.86,0x99978f);
    f.mass(0,b.h+1.39,0,2.73,.12,1.98,0xb7bab4);
    for(let i=0;i<4;i++)f.box(0,b.h+.42+i*.18,.96,1.94,.091,.09,0x555e61);
  }
}
