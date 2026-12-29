import * as T from "three";
import {paintMaterial} from "./road-paint.js";
import {SIZE,surfaceAt} from "./daegu-art-grid.js";
import {bankTile} from "./daegu-embankment.js";
import {arrowParts} from "./daegu-lanes.js";

// A 5 m arrow is only ~40 pixels long in the near ground texture.
// Clip each convex part against the actual ground triangles so the paint
// remains sharp and follows the grade, even across a tile or slope break.
function clip(poly,ax,az,limit){
  if(!poly.length)return poly;
  const result=[];
  let a=poly.at(-1),s=ax*a.x+az*a.z-limit;
  for(const b of poly){
    const t=ax*b.x+az*b.z-limit;
    if((s>0)!==(t>0)){
      const u=s/(s-t);
      result.push({x:az===0?limit*ax:a.x+(b.x-a.x)*u,z:ax===0?limit*az:a.z+(b.z-a.z)*u});
    }
    if(t<=0)result.push(b);
    a=b;s=t;
  }
  return result;
}

const rgb=hex=>new T.Color(hex).toArray().map(c=>Math.round(c*255));
const white=rgb(0xf0eee1),gold=rgb(0xffbe33);

// exposed(x,z): 그 자리가 드러난 차도인지. 다른 포장이 덮은 자리에는 선을 긋지 않는다.
export function markingGeometry(tile,marks,grid,exposed=null){
  if(!marks?.size)return;
  const x0=tile.x-SIZE/2,z0=tile.z-SIZE/2,x1=x0+SIZE,z1=z0+SIZE;
  const step=bankTile(x0,z0)?1:3;
  const pos=[],index=[],colors=[];
  // The regular ground has already sampled these heights. Interpolate
  // the same diagonal directly, avoiding a fresh grade lookup per vertex.
  // The bank uses a split mesh and must use its own surface sampler.
  const n=SIZE/step;
  function height(x,z){
    if(!grid||step===1)return surfaceAt(x,z);
    const u=(x-x0)/step,v=(z-z0)/step;
    const i=Math.max(0,Math.min(n-1,Math.floor(u))),j=Math.max(0,Math.min(n-1,Math.floor(v)));
    const a=j*(n+1)+i,s=u-i,t=v-j;
    return grid.getY(a)*(1-Math.max(s,t))+grid.getY(a+n+2)*Math.min(s,t)+
      grid.getY(a+(s>t?1:n+1))*Math.abs(s-t);
  }
  function polygon(poly,color){
    if(poly.length<3)return;
    const base=pos.length/3;
    for(const {x,z} of poly){
      pos.push(x,height(x,z)+.011,z);
      colors.push(...color);
    }
    const a=poly[0];
    for(let i=2;i<poly.length;i++){
      const b=poly[i-1],c=poly[i];
      const area=(c.x-a.x)*(b.z-a.z)-(c.z-a.z)*(b.x-a.x);
      if(Math.abs(area)<1e-7)continue;
      if(area>0)index.push(base,base+i-1,base+i);
      else index.push(base,base+i,base+i-1);
    }
  }
  function drape(local,color){
    let left=x1,right=x0;
    for(const p of local){left=Math.min(left,p.x);right=Math.max(right,p.x);}
    const firstX=Math.max(x0,Math.floor(left/step)*step);
    for(let i=firstX;i<Math.min(x1,right);i+=step){
      const strip=clip(clip(local,-1,0,-i),1,0,i+step);
      // Recompute the bounds after the first clip. Long diagonal lines
      // cost only the cells they touch, not the area of the bounding box.
      let top=z1,bottom=z0;
      for(const p of strip){top=Math.min(top,p.z);bottom=Math.max(bottom,p.z);}
      const firstZ=Math.max(z0,Math.floor(top/step)*step);
      for(let j=firstZ;j<Math.min(z1,bottom);j+=step){
        const cell=clip(clip(strip,0,-1,-j),0,1,j+step);
        polygon(clip(cell,1,-1,i-j),color);
        polygon(clip(cell,-1,1,j-i),color);
      }
    }
  }
  function stripe({run,offset,width,gold:yellow,dash}){
    const color=yellow?gold:white,pad=Math.abs(offset)*1.5+1;
    const l=offset-width/2,r=offset+width/2;
    for(let j=1;j<run.length;j++){
      const a=run[j-1],b=run[j];
      if(Math.min(a.x,b.x)>x1+pad||Math.max(a.x,b.x)<x0-pad||
         Math.min(a.z,b.z)>z1+pad||Math.max(a.z,b.z)<z0-pad)continue;
      const at=(d,w)=>{
        const t=(d-a.d)/(b.d-a.d);
        return {x:a.x+(b.x-a.x)*t+w*(a.nx+(b.nx-a.nx)*t),
          z:a.z+(b.z-a.z)*t+w*(a.nz+(b.nz-a.nz)*t)};
      };
      function band(start,end){
        if(end<=start)return;
        if(!exposed){drape([at(start,l),at(start,r),at(end,r),at(end,l)],color);return;}
        // 두 걸음씩 끊어 보고, 드러난 구간만 이어서 긋는다.
        const n=Math.max(1,Math.ceil((end-start)/1.5));
        let from=null;
        for(let k=0;k<n;k++){
          const s=start+(end-start)*k/n,e=start+(end-start)*(k+1)/n,m=at((s+e)/2,offset);
          if(exposed(m.x,m.z)){
            from??=s;
            if(k===n-1)drape([at(from,l),at(from,r),at(e,r),at(e,l)],color);
          }else if(from!==null){
            drape([at(from,l),at(from,r),at(s,r),at(s,l)],color);from=null;
          }
        }
      }
      if(!dash){band(a.d,b.d);continue;}
      let lo=a.d,hi=b.d;
      for(const {path,sign} of run.solid??[]){
        if(sign>0)hi=Math.min(hi,path[0].d);
        else lo=Math.max(lo,path.at(-1).d);
      }
      for(let d=Math.floor(lo/8)*8;d<hi;d+=8)band(Math.max(d,lo),Math.min(d+3,hi));
    }
  }
  for(const mark of marks){
    if(mark.run){stripe(mark);continue;}
    const {x,z,dx,dz,direction,size,rect}=mark;
    if(!rect&&(x<x0-3||x>x1+3||z<z0-3||z>z1+3))continue;
    // A signed zebra continues across a flush, differently paved junction.
    if(exposed&&rect&&!mark.zebra){
      // 횡단보도 띠와 정지선도 덮인 자리에서는 긋지 않는다.
      const cu=(rect[0]+rect[4])/2*size,cv=(rect[1]+rect[5])/2*size;
      if(!exposed(x-dz*cu+dx*cv,z+dx*cu+dz*cv))continue;
    }
    for(const part of rect?[rect]:arrowParts(direction)){
      const local=[];
      for(let i=0;i<part.length;i+=2){
        const u=part[i]*size,v=part[i+1]*size;
        local.push({x:x-dz*u+dx*v,z:z+dx*u+dz*v});
      }
      drape(local,white);
    }
  }
  if(!index.length)return;
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  g.setAttribute("color",new T.Uint8BufferAttribute(colors,3,true));
  g.setIndex(index);g.computeVertexNormals();
  return g;
}

let paint;
export function addLaneMarkings(tile,terrain,marks,exposed){
  const g=markingGeometry(tile,marks,terrain.geometry.attributes.position,exposed);
  if(!g)return;
  // 모든 도시가 함께 쓰는 노면 도료: 두께 없이 바닥에 붙고, 골재 결이 비치며 군데군데 닳는다.
  paint??=paintMaterial(0xffffff,{vertexColors:true});
  const mesh=new T.Mesh(g,paint);
  mesh.name="대구 차선과 진행 방향";
  mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;
  terrain.add(mesh);
  terrain.userData.lanePaint=g;
}
