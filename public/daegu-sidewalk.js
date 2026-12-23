// Shared sections for the visible walkway and ground contact. In local
// road coordinates u runs along the street, v outwards from the kerb.
import {roads} from "./daegu-layout.js";
import {lanePlan,laneGeometry,seongseoSidewalk} from "./daegu-lanes.js";
import {createDaeguRoadClearance} from "./daegu-road-clearance.js";
import {underDeck} from "./daegu-overpass.js";
import {SIZE} from "./daegu-art-grid.js";

export const curbHeight=.15;
export let pavementRevision=0;
const clamp=t=>Math.max(0,Math.min(1,t));
const bin=x=>Math.floor(x/10),key=(u,v)=>u*4096+v;
const active=new Map(),ends=new WeakMap();
let clearance;

function widthFor(r,p,plan){
  if(r.kind!=="street"||r.deck||r.tunnel||r.bridge||!plan||
     /^(motorway|trunk|busway)/.test(plan.highway)||plan.highway?.endsWith("_link"))return 0;
  if(r.name==="강정본길")return 3.6;
  if(plan.width<5.5)return 0;
  return seongseoSidewalk(r,p,plan.width)||(plan.width>=11?3.45:plan.width>=8?2.55:1.86);
}
function basis(r){
  let data=ends.get(r);if(data)return data;
  let length=0;
  const pts=r.points.map((p,i,all)=>{
    if(i)length+=Math.hypot(p.x-all[i-1].x,p.z-all[i-1].z);
    return {...p,d:length};
  });
  const cuts=laneGeometry(r).stops.map(s=>s.p.d);
  data={pts,cuts,length};
  ends.set(r,data);
  return data;
}
function corner(pts,i,nx,nz){
  if(i<=0||i>=pts.length-1)return [nx,nz];
  const a=pts[i-1],b=pts[i],c=pts[i+1],d=b.d-a.d,e=c.d-b.d;
  if(d<.03||e<.03)return [nx,nz];
  const u=(a.z-b.z)/d+(b.z-c.z)/e,v=(b.x-a.x)/d+(c.x-b.x)/e;
  const m=Math.max(1.55,u*nx+v*nz);
  return [u/m,v/m];
}

// Only the parent terrain tile owns a section. Adjacent pieces reuse the
// exact miter and same crossfall even if they were streamed independently.
export function sidewalkSections(tile){
  clearance??=createDaeguRoadClearance(roads);
  const sections=[];
  const ruled=new Set();
  for(const link of tile.roads){
    const r=link.road,plan=lanePlan(r),nominal=widthFor(r,link.a,plan);
    if(!nominal||underDeck(link)||ruled.has(r))continue;
    ruled.add(r);
    const {pts,cuts,length}=basis(r),half=plan.width/2+.025;
    const pad=SIZE/2+half+nominal+2;
    const opts={range:nominal+1,ignore:q=>q===r};
    for(let j=1;j<pts.length;j++){
      const p=pts[j-1],q=pts[j],len=q.d-p.d;
      if(len<.03||Math.min(p.x,q.x)>tile.x+pad||Math.max(p.x,q.x)<tile.x-pad||
         Math.min(p.z,q.z)>tile.z+pad||Math.max(p.z,q.z)<tile.z-pad)continue;
      const dx=(q.x-p.x)/len,dz=(q.z-p.z)/len;
      const n=Math.ceil(len/1.45);
      const start=corner(pts,j-1,-dz,dx),end=corner(pts,j,-dz,dx);
      for(const side of [-1,1]){
        // On paired one-way lines the inner verge belongs to the median.
        if(plan.oneway&&side*plan.oneway<0)continue;
        let prev;
        for(let i=0;i<=n;i++){
          const along=len*i/n,u=p.d+along;
          const cx=p.x+dx*along,cz=p.z+dz*along;
          if(Math.abs(cx-tile.x)>pad||Math.abs(cz-tile.z)>pad){prev=null;continue;}
          const nx=side*(i===0?start[0]:i===n?end[0]:-dz);
          const nz=side*(i===0?start[1]:i===n?end[1]:dx);
          const x=cx+nx*half,z=cz+nz*half;
          const space=clearance.nearest(x,z,0,opts)?.clearance??Infinity;
          const width=Math.min(nominal,space-.38);
          // Lowered crossings, driveway mouths and smooth run-outs at
          // dead ends. Keep the through walking strip flush at an entry.
          let gap=Math.min(u,length-u,space-2.4);
          for(const cut of cuts)gap=Math.min(gap,Math.abs(u-cut)-1.87);
          const h=curbHeight*clamp(gap/1.62);
          const next={x,z,u,nx,nz,h,width};
          if(prev&&Math.min(width,prev.width)>1.06&&(h||prev.h)){
            const mx=(prev.x+x)*.5,mz=(prev.z+z)*.5;
            if(Math.floor(mx/SIZE)===tile.u&&Math.floor(mz/SIZE)===tile.v&&
               (x-prev.x)*dx+(z-prev.z)*dz>.03&&
               (x+nx*width-prev.x-prev.nx*prev.width)*dx+(z+nz*width-prev.z-prev.nz*prev.width)*dz>.03){
              sections.push({a:prev,b:next,side,dx,dz,r});
            }
          }
          prev=next;
        }
      }
    }
  }
  return sections;
}

export function activateSidewalks(sections){
  if(sections.length)pavementRevision++;
  const owned=new Set();
  for(const s of sections){
    const {a,b}=s,ax=a.x+a.nx*a.width,az=a.z+a.nz*a.width,bx=b.x+b.nx*b.width,bz=b.z+b.nz*b.width;
    for(let i=bin(Math.min(a.x,b.x,ax,bx)-.1);i<=bin(Math.max(a.x,b.x,ax,bx)+.1);i++){
      for(let j=bin(Math.min(a.z,b.z,az,bz)-.1);j<=bin(Math.max(a.z,b.z,az,bz)+.1);j++){
        const k=key(i,j);
        if(!active.has(k))active.set(k,new Set());
        active.get(k).add(s);owned.add(k);
      }
    }
  }
  return ()=>{
    if(sections.length)pavementRevision++;
    const gone=new Set(sections);
    for(const k of owned){
      const cell=active.get(k);
      if(!cell)continue;
      for(const s of cell)if(gone.has(s))cell.delete(s);
      if(!cell.size)active.delete(k);
    }
  };
}

export function pavementRise(x,z){
  const near=active.get(key(bin(x),bin(z)));
  if(!near)return 0;
  let h=0;
  for(const {a,b,dx,dz,side} of near){
    const v=((z-a.z)*dx-(x-a.x)*dz)*side;
    if(v<-.06||v>Math.max(a.width,b.width)+.05)continue;
    // Both cut planes are perpendicular to the bisector at the join.
    const p=(x-a.x)*a.nz-(z-a.z)*a.nx;
    const q=(b.x-x)*b.nz-(b.z-z)*b.nx;
    if(p*side<-.002||q*side<-.002)continue;
    const t=clamp(p/(p+q||1)),w=a.width+(b.width-a.width)*t;
    h=Math.max(h,(a.h+(b.h-a.h)*t)*clamp((v+.06)/.145)*clamp((w+.05-v)/.12));
  }
  return h;
}
