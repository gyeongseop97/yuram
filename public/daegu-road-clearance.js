import {lanePlan} from "./daegu-lanes.js";

// Match the asphalt and lane markings. A boulevard mapped as two one-way
// roads has a genuine gap between the two edges, not a lane down its centre.
export const roadHalfWidth=road=>(lanePlan(road)?.width??road.width)*.5;
export const expressRoad=road=>/^(trunk|motorway)/.test(lanePlan(road)?.highway);
const expressOnly={accept:expressRoad};
const vehicles=road=>road.kind==="street"||road.kind==="alley";
const indexes=new WeakMap();
const bin=n=>Math.floor(n/40),key=(i,j)=>i*4096+j;
const padding=5;

export function createDaeguRoadClearance(roads){
  if(indexes.has(roads))return indexes.get(roads);
  const bins=new Map(),widths=roads.map(roadHalfWidth);
  const count=roads.length;
  for(let n=0;n<count;n++){
    const road=roads[n];
    const pad=widths[n]+padding;
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1],b=road.points[i];
      if((a.x-b.x)**2+(a.z-b.z)**2<.03**2)continue;
      const x0=bin(Math.min(a.x,b.x)-pad),x1=bin(Math.max(a.x,b.x)+pad);
      const z0=bin(Math.min(a.z,b.z)-pad),z1=bin(Math.max(a.z,b.z)+pad);
      for(let u=x0;u<=x1;u++)for(let v=z0;v<=z1;v++){
        const id=key(u,v);
        let list=bins.get(id);
        if(!list)bins.set(id,list=[]);
        // One integer per segment reference, no duplicate city geometry.
        list.push(i*count+n);
      }
    }
  }

  // Search one cell for ordinary anchors. Larger objects may span cells.
  // Include round caps at bends and at junctions, as in the asphalt pass.
  function query(x,z,radius,opts,first){
    const accept=opts?.accept,ignore=opts?.ignore;
    let best=first?0:opts?.range??0,hit=null;
    const extra=Math.max(0,radius+best-padding);
    const x1=bin(x+extra),z1=bin(z+extra);
    for(let u=bin(x-extra);u<=x1;u++)for(let v=bin(z-extra);v<=z1;v++){
      const list=bins.get(key(u,v));
      if(!list)continue;
      for(const id of list){
        const n=id%count,road=roads[n],half=widths[n],reach=half+radius+best;
        if(reach<=0||!accept&&!vehicles(road))continue;
        const j=Math.floor(id/count);
        const a=road.points[j-1],b=road.points[j],dx=b.x-a.x,dz=b.z-a.z;
        const d2=dx*dx+dz*dz,t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/d2));
        const px=a.x+t*dx,pz=a.z+t*dz,rx=x-px,rz=z-pz,r2=rx*rx+rz*rz;
        if(r2>=reach*reach)continue;
        if(first&&!accept&&!ignore)return true;
        const len=Math.sqrt(d2),ux=dx/len,uz=dz/len;
        const segment={road,a,b,half,len,ux,uz};
        if(accept&&!accept(road,segment)||ignore?.(road,segment))continue;
        if(first)return true;
        const distance=Math.sqrt(r2);
        best=distance-half-radius;
        hit={...segment,x:px,z:pz,distance,clearance:best,
          nx:distance>1e-6?rx/distance:-uz,nz:distance>1e-6?rz/distance:ux};
      }
    }
    return hit;
  }
  // nearest returns the deepest conflict, or an edge within opts.range.
  // A relocated anchor must clear *every* crossing, including other segments
  // of its own road. Don't jump to a distant block when a corner is full.
  function moveToVerge(x,z,radius=0,opts){
    const X=x,Z=z;
    for(let i=0;i<4;i++){
      const hit=query(x,z,radius,opts,false);
      if(!hit||hit.clearance>=0)return !opts?.fits||opts.fits(x,z)?{x,z}:null;
      x+=hit.nx*(.08-hit.clearance);
      z+=hit.nz*(.08-hit.clearance);
      if((x-X)**2+(z-Z)**2>(opts?.maxMove??4)**2)return null;
    }
    return null;
  }
  const index={
    isClear:(x,z,radius=0,opts)=>!query(x,z,radius,opts,true),
    plantingFits:(x,z,opts)=>!query(x,z,.8,opts,true)&&!query(x,z,1.8,expressOnly,true),
    nearest:(x,z,radius=0,opts)=>query(x,z,radius,opts,false),
    moveToVerge
  };
  indexes.set(roads,index);
  return index;
}
