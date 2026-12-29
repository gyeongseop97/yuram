// Shared sections for the visible walkway and ground contact. In local
// road coordinates u runs along the street, v outwards from the kerb.
import {visitorLots} from "./daegu-city-parks.js";
import {roads} from "./daegu-layout.js";
import {lanePlan,laneGeometry,seongseoSidewalk} from "./daegu-lanes.js";
import {createDaeguRoadClearance} from "./daegu-road-clearance.js";
import {deckSections,overhead} from "./daegu-overpass.js";
import {SIZE} from "./daegu-art-grid.js";
import {gangchangRise,bridgeLevel} from "./daegu-west-bridges.js";
import {mergeEdge} from "./daegu-dasa-merge.js";

export const curbHeight=.15;
export let pavementRevision=0;
const clamp=t=>Math.max(0,Math.min(1,t));
const bin=x=>Math.floor(x/10),key=(u,v)=>u*4096+v;
const active=new Map(),ends=new WeakMap();
let clearance,elevated;

// The gutter ends at the road edge. The outside of the kerb either carries
// paving or returns to the original surface (grass, earth or hardstanding).
export const gutter=.34,stoneWidth=.28;
export const vergeRise=(v,w)=>clamp((w-v)/(.72*(w-stoneWidth)));
function pavedWidth(r,p,plan){
  if(r.dasaApproach)return 1.65;
  if(!plan||/^(motorway|trunk|busway)/.test(plan.highway)||
     plan.highway?.endsWith("_link")||plan.width<5.5){
    if(r.name==="강정본길"&&p.x>=-12038&&p.x<=-11705&&p.z>=2860&&p.z<=2958)return 3.6;
    return 0;
  }
  return seongseoSidewalk(r,p,plan.width)||(plan.width>=11?3.45:plan.width>=8?2.55:1.86);
}

// Do not cut the lower kerbs at an unrelated flyover. A road may have
// one end on the ground, so check its actual clearance near the overlap.
function raisedRoads(){
  const parts=new Map();
  for(const s of deckSections()){
    if(overhead(s.road)||Math.max(s.a.y-s.a.g,s.b.y-s.b.g)<.2)continue;
    let list=parts.get(s.road);
    if(!list)parts.set(s.road,list=[]);
    list.push(s);
  }
  return parts;
}
function above(r,x,z,margin=0){
  if(overhead(r))return true;
  const spans=elevated.get(r);
  if(!spans)return false;
  for(const {a,b,ux,uz,len,half} of spans){
    const dx=x-a.x,dz=z-a.z,along=dx*ux+dz*uz;
    if(along<-.05||along>len+.05||Math.abs(dx*uz-dz*ux)>half+margin)continue;
    const t=clamp(along/len);
    if((a.y-a.g)*(1-t)+(b.y-b.g)*t>.20)return true;
  }
  return false;
}
function endJoin(r,p,q,half,sign){
  const dx=p.x-q.x,dz=p.z-q.z,d=Math.hypot(dx,dz);
  if(!d)return null;
  const hit=clearance.nearest(p.x,p.z,0,{ignore:(other,{a,b,half:w,len})=>{
    if(r===other||Math.abs(w-half)>.06||other.deck)return true;
    const n=a.x===p.x&&a.z===p.z?b:b.x===p.x&&b.z===p.z?a:null;
    if(!n||above(other,p.x,p.z))return true;
    const cosine=((n.x-p.x)*dx+(n.z-p.z)*dz)/(len*d);
    return cosine<(other.tunnel?.94:.992);
  }});
  if(!hit)return null;
  const n=hit.a.x===p.x&&hit.a.z===p.z?hit.b:hit.a;
  const ux=(n.x-p.x)/hit.len,uz=(n.z-p.z)/hit.len;
  const denom=1+(dx*ux+dz*uz)/d;
  // Use the same plane on either side of the way boundary. A portal
  // already has a square end, perpendicular to the tunnel itself.
  const normal=hit.road.tunnel?[-sign*uz,sign*ux]:
    [-sign*(uz+dz/d)/denom,sign*(ux+dx/d)/denom];
  return {a:hit.a,road:hit.road,normal};
}
function basis(r,half){
  let data=ends.get(r);if(data)return data;
  let length=0;
  const pts=r.points.map((p,i,all)=>{
    if(i)length+=Math.hypot(p.x-all[i-1].x,p.z-all[i-1].z);
    return {...p,d:length};
  });
  const cuts=lanePlan(r)?laneGeometry(r).stops.map(s=>s.p.d):[];
  const start=endJoin(r,pts[0],pts[1],half,-1),end=endJoin(r,pts.at(-1),pts.at(-2),half,1);
  data={pts,cuts,length,start,end};
  ends.set(r,data);
  return data;
}
function corner(pts,i,nx,nz){
  if(i<=0||i>=pts.length-1)return [nx,nz];
  const a=pts[i-1],b=pts[i],c=pts[i+1],d=b.d-a.d,e=c.d-b.d;
  if(d<.03||e<.03)return [nx,nz];
  const u=(a.z-b.z)/d+(b.z-c.z)/e,v=(b.x-a.x)/d+(c.x-b.x)/e;
  const m=u*nx+v*nz;
  // A switchback needs two independent ends. A clamped bisector on a
  // hairpin would move the kerb through the middle of both carriageways.
  if(m<.82)return [nx,nz];
  return [u/m,v/m];
}


// Only the parent terrain tile owns a section. Adjacent pieces reuse the
// exact miter and same crossfall even if streamed independently.
export function sidewalkSections(tile){
  const driveways=visitorLots.filter(l=>Math.abs(l.x-tile.x)<SIZE/2+40&&Math.abs(l.z-tile.z)<SIZE/2+40);
  clearance??=createDaeguRoadClearance(roads);
  elevated??=raisedRoads();
  const sections=[],ruled=new Set();
  for(const link of tile.roads){
    const r=link.road,plan=lanePlan(r);
    if(!plan&&r.kind!=="alley"||r.deck||r.taxiBay||r.tunnel||r.points.length<2||
       overhead(r)||ruled.has(r))continue;
    ruled.add(r);
    const half=(plan?.width??r.width)/2;
    const {pts,cuts,length,start,end}=basis(r,half);
    const paved=pavedWidth(r,link.a,plan);
    const apron=r.kind==="alley"?1.45:1.85;
    const radius=half+gutter,pad=SIZE/2+radius+Math.max(paved,apron)+2;
    let sx,sz,segment,before,after,joined;
    // Ignore only the continuation segment. At a Y junction another
    // segment of the same named way can still be a separate traffic lane.
    const opts={range:0,ignore:(q,{a})=>{
      if(q===r){
        const i=segment;
        return a===r.points[i-1]||a===before||a===after;
      }
      if(q.deck&&(r===roads[13832]||r===roads[14715]))return true;
      const mouth=q===roads[14567]||q===roads[14652];
      if(joined?.outer&&(q.dasaApproach||mouth)||r.dasaApproach&&mouth)return true;
      return a===start?.a&&q===start.road||a===end?.a&&q===end.road||above(q,sx,sz,opts.range);
    }};
    for(let j=1;j<pts.length;j++){
      const p=pts[j-1],q=pts[j],len=q.d-p.d;
      if(len<.03||Math.min(p.x,q.x)>tile.x+pad||Math.max(p.x,q.x)<tile.x-pad||
         Math.min(p.z,q.z)>tile.z+pad||Math.max(p.z,q.z)<tile.z-pad)continue;
      const dx=(q.x-p.x)/len,dz=(q.z-p.z)/len;
      segment=j;
      const follows=(a,b)=>(b.x-a.x)*dx+(b.z-a.z)*dz>=-.18*(b.d-a.d);
      before=j>1&&follows(pts[j-2],p)?r.points[j-2]:null;
      after=j+1<pts.length&&follows(q,pts[j+1])?r.points[j]:null;
      const n=Math.ceil(len/(p.x< -11000?1.2:1.85));
      const mergeStart=r.dasaApproach&&j===1&&p.z===roads[14567].points.at(-1).z;
      const normA=mergeStart?[1,0]:j===1&&start?start.normal:corner(pts,j-1,-dz,dx);
      const normB=j===pts.length-1&&end?end.normal:corner(pts,j,-dz,dx);
      for(const side of [-1,1]){
        // The inside of a one-way road can be a grass divider or an open
        // bank. The curb continues there, with paving only on the footpath.
        const bank=!paved||side*(plan?.oneway??0)<0;
        opts.range=Math.max(paved,apron)+1.4;
        let prev;
        for(let i=0;i<=n;i++){
          const along=len*i/n,u=p.d+along;
          // The short footpath on the northbound approach begins only
          // at the signal. The rest is guardrail over a stone gutter.
          const verge=bank||(r.dasaApproach&&!cuts.some(d=>u>=d-10&&u<=d+2));
          const nominal=verge?apron:paved;
          const cx=p.x+dx*along,cz=p.z+dz*along;
          if(Math.abs(cx-tile.x)>pad||Math.abs(cz-tile.z)>pad||above(r,cx,cz)){prev=null;continue;}
          const t=i/n;
          joined=cz<1864&&cz>1831?mergeEdge(r,side,cz):undefined;
          const nx=joined?side:side*(normA[0]+t*(normB[0]-normA[0]));
          const nz=joined?0:side*(normA[1]+t*(normB[1]-normA[1]));
          const x=sx=joined?joined.x+side*gutter:cx+nx*radius,z=sz=cz+nz*radius;
          const space=clearance.nearest(x,z,0,opts)?.clearance??Infinity;
          const width=Math.min(nominal,space-.36);
          // Leave perpendicular turn paths open, but don't suppress the
          // curb at a collinear road split or at the lip of a tunnel.
          let gap=Math.min(start||r.dasaApproach?Infinity:u,end||joined?.outer?Infinity:length-u,space-(verge?1.45:2.4));
          for(const cut of cuts)gap=Math.min(gap,Math.abs(u-cut)-1.87);
          // Southbound, leave the striped island and its flexible posts
          // flush until the planted divider begins (buildDasaEdges).
          if(side===-1&&r===roads[14632]||side===1&&r===roads[14653])gap=Math.min(gap,cz-1861);
          for(const l of driveways){
            const {u,v}=l.local(x,z);
            if(v>=-l.gap-.2&&v<=l.end)gap=Math.min(gap,Math.abs(u)-3.55);
          }
          const h=curbHeight*clamp(gap/1.58);
          const next={x,z,u,nx,nz,h,width};
          if(prev&&Math.min(width,prev.width)>(verge?.55:1.06)&&(h||prev.h)){
            const mx=(prev.x+x)*.5,mz=(prev.z+z)*.5;
            if(Math.floor(mx/SIZE)===tile.u&&Math.floor(mz/SIZE)===tile.v&&
               (x-prev.x)*dx+(z-prev.z)*dz>.03&&
               (x+nx*width-prev.x-prev.nx*prev.width)*dx+(z+nz*width-prev.z-prev.nz*prev.width)*dz>.03){
              sections.push({a:prev,b:next,side,dx,dz,r,verge});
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

export function pavementRise(x,z,hintY){
  // Do not add either of the bridge kerbs to the road under the bridge,
  // or the verge of the riverside road to the lanes on top.
  if(x< -11000&&x> -11360&&z>1610&&z<1770){
    const deck=bridgeLevel(x,z);
    if(deck!==undefined&&(!Number.isFinite(hintY)||hintY>deck-2))return gangchangRise(x,z);
  }
  const near=active.get(key(bin(x),bin(z)));
  if(!near)return 0;
  let h=0;
  for(const {a,b,dx,dz,side,verge} of near){
    const v=((z-a.z)*dx-(x-a.x)*dz)*side;
    if(v<-.06||v>Math.max(a.width,b.width)+.05)continue;
    // Both cut planes are perpendicular to the bisector at the join.
    const p=(x-a.x)*a.nz-(z-a.z)*a.nx;
    const q=(b.x-x)*b.nz-(b.z-z)*b.nx;
    if(p*side<-.002||q*side<-.002)continue;
    const t=clamp(p/(p+q||1)),w=a.width+(b.width-a.width)*t;
    const rear=verge?vergeRise(v,w):clamp((w+.05-v)/.12);
    h=Math.max(h,(a.h+(b.h-a.h)*t)*clamp((v+.06)/.145)*rear);
  }
  return h;
}
