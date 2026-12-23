import {roads,daeguWalkable} from "./daegu-layout.js";
import {roadHalfWidth,createDaeguRoadClearance} from "./daegu-road-clearance.js";
import {laneGeometry} from "./daegu-lanes.js";
import {underDeck} from "./daegu-overpass.js";
import {SIZE} from "./daegu-art-grid.js";

// Each pair names the source ways on the two sides of a physical island.
// At Dongdaegu Station the two busways run *between* the boarding islands.
// Dalseong-ro has low planted beds below Line 3, up to two metres wide.
// https://dgmbc.com/NewsArticle/560981
// https://ichannela.com/news/detail/60735289-2.do
const pairs=new Map(),divided=new Set();
for(const [i,j,kind] of [[5738,8115,"bus"],[5746,8116,"bus"],[256,9421,"garden"],[9420,8135,"garden"],
  [436,7873,"bridge"],[424,7854,"bridge"],[418,5620,"bridge"]]){
  pairs.set(roads[i],{other:roads[j],kind});
  if(kind==="bridge"){divided.add(roads[i]);divided.add(roads[j]);}
}
const all={accept:()=>true};
let index;

// Check the whole span, not just post anchors. Half the sample interval
// is added to the radius so even an oblique kerb clips the offending span.
function clear(a,b,r,opts){
  const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.48);
  for(let i=0;i<=n;i++){
    const t=i/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
    if(!index.isClear(x,z,r+.24,opts))return false;
  }
  return true;
}
export function bridgeRails(segment,visit){
  if(underDeck(segment))return;
  index??=createDaeguRoadClearance(roads);
  const {a,dx,dz,len,road}=segment,n=Math.ceil(len/2.5);
  const path=road.kind==="walk"||road.kind==="trail";
  const opts=path?{accept:r=>r!==road}:all;
  for(const side of [-1,1]){
    // One median between the carriageways, one railing on each outer edge.
    if(side===1&&divided.has(road))continue;
    const offset=side*(roadHalfWidth(road)+(path?.065:.5));
    let prev;
    for(let i=0;i<=n;i++){
      const p={x:a.x+dx*i/n+dz/len*offset,z:a.z+dz*i/n-dx/len*offset};
      if(prev&&clear(prev,p,.14,opts)){
        // A parallel footbridge already has a barrier on the road side.
        const beside=path&&index.nearest(p.x,p.z,0,{range:6,accept:(r,s)=>r.bridge&&r.kind==="street"&&
          Math.abs(s.ux*dx+s.uz*dz)>.92*len&&side*((s.a.x-p.x)*dz-(s.a.z-p.z)*dx)>0});
        if(!beside)visit(prev,p);
      }
      prev=p;
    }
  }
}

// Intersect the left normal with the opposing kerb. If the other way
// bends away or ends, stop the island instead of extrapolating across
// a turning pocket. Surveyed widths can differ on the two carriageways.
function centre(segment,other,t){
  const {a,dx,dz,len,road}=segment,x=a.x+dx*t,z=a.z+dz*t;
  for(let i=1;i<other.points.length;i++){
    const p=other.points[i-1],q=other.points[i],u=q.x-p.x,v=q.z-p.z,dot=dx*u+dz*v;
    if(Math.abs(dot)<.91*len*Math.hypot(u,v)||!dot)continue;
    const f=((x-p.x)*dx+(z-p.z)*dz)/dot;
    if(f<0||f>1)continue;
    const span=((p.x+u*f-x)*dz-(p.z+v*f-z)*dx)/len;
    const edge=roadHalfWidth(road),gap=span-edge-roadHalfWidth(other);
    if(gap<1.08||gap>8)continue;
    const offset=(edge+gap/2)/len;
    return {x:x+dz*offset,z:z-dx*offset,gap};
  }
}
export function dividerSections(tile,visit){
  index??=createDaeguRoadClearance(roads);
  for(const segment of tile.roads){
    const {road,len}=segment,pair=pairs.get(road);
    if(!pair||len<.3||underDeck(segment))continue;
    const {other,kind}=pair,n=Math.ceil(len/2.7);
    let b=centre(segment,other,0);
    for(let i=1;i<=n;i++){
      const a=b;
      b=centre(segment,other,i/n);
      if(!a||!b)continue;
      const x=(a.x+b.x)/2,z=(a.z+b.z)/2;
      if(Math.floor(x/SIZE)!==tile.u||Math.floor(z/SIZE)!==tile.v)continue;
      const width=Math.min(kind==="garden"?2:kind==="bus"?2.66:.46,Math.min(a.gap,b.gap)-.78);
      if(!clear(a,b,width*.5+.045,all))continue;
      if(kind!=="bridge"&&!daeguWalkable({x,z}))continue;
      if([road,other].some(r=>laneGeometry(r).stops.some(({p})=>
        Math.abs((x-p.x)*p.dx+(z-p.z)*p.dz)<3.65)))continue;
      visit({a,b,x,z,width,kind,road});
    }
  }
}
