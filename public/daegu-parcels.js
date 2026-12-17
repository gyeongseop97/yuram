// The Dongseong-ro district extends from the station approach to Banwoldang.
// Use the outlines already in daegu-geography, including their concavities.
export const inDongseong=p=>p.x>=-580&&p.x<=570&&p.z>=-790&&p.z<=500;

// Rounded wall clearance rather than an enlarged bounding rectangle. Shared
// by camera probes, walking, and route finding. The polygon is not closed.
export function insideParcel(x,z,{points},pad=0){
  let inside=false;
  const radius=pad*pad;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[j],b=points[i],dx=b.x-a.x,dz=b.z-a.z;
    if((a.z>z)!==(b.z>z)&&x<a.x+dx*(z-a.z)/dz)inside=!inside;
    if(x<Math.min(a.x,b.x)-pad||x>Math.max(a.x,b.x)+pad||
       z<Math.min(a.z,b.z)-pad||z>Math.max(a.z,b.z)+pad)continue;
    const u=x-a.x,v=z-a.z;
    const t=Math.max(0,Math.min(1,(u*dx+v*dz)/(dx*dx+dz*dz||1)));
    if((u-t*dx)**2+(v-t*dz)**2<=radius)return true;
  }
  return inside;
}

function signedArea(points){
  let area=0;
  for(let i=0,j=points.length-1;i<points.length;j=i++)
    area+=points[j].x*points[i].z-points[i].x*points[j].z;
  return area*.5;
}

// A small number of playable shops replace all or part of mapped buildings.
// Follow the original walls up to each intersection, then follow the back
// wall of the playable shop. This preserves the rest of a neighbouring lot
// even when its bounding rectangle overlaps the entire storefront.
function subtractShop(points,shop){
  const w=shop.w/2+.025,d=shop.d/2+.025;
  const rect=[{x:shop.x-w,z:shop.z-d},{x:shop.x+w,z:shop.z-d},
    {x:shop.x+w,z:shop.z+d},{x:shop.x-w,z:shop.z+d}];
  const c=Math.cos(shop.yaw??0),s=Math.sin(shop.yaw??0);
  if(shop.yaw)for(const p of rect){
    const u=p.x-shop.x,v=p.z-shop.z;
    p.x=shop.x+c*u+s*v;p.z=shop.z-s*u+c*v;
  }
  if(signedArea(points)>0)rect.reverse();
  const edges=ring=>ring.map((a,i)=>({a,b:ring[(i+1)%ring.length],cuts:[]}));
  const boundary=edges(points),mask=edges(rect);
  let crosses=false;
  for(const edge of boundary)for(const side of mask){
    const {a,b}=edge,{a:c,b:e}=side;
    const dx=b.x-a.x,dz=b.z-a.z,u=e.x-c.x,v=e.z-c.z;
    const det=dx*v-dz*u;
    if(!det)continue;
    const t=((c.x-a.x)*v-(c.z-a.z)*u)/det;
    const s=((c.x-a.x)*dz-(c.z-a.z)*dx)/det;
    if(t<=0||t>=1||s<=0||s>=1)continue;
    const p={x:a.x+t*dx,z:a.z+t*dz};
    edge.cuts.push({p,t});side.cuts.push({p,t:s});crosses=true;
  }
  const inShop=(x,z)=>Math.abs((x-shop.x)*c-(z-shop.z)*s)<w&&Math.abs((x-shop.x)*s+(z-shop.z)*c)<d;
  if(!crosses)return inShop(points[0].x,points[0].z)||insideParcel(shop.x,shop.z,{points})?[]:[points];
  const next=new Map();
  function retain(edges,keep){
    for(const {a,b,cuts} of edges){
      cuts.sort((p,q)=>p.t-q.t);
      let prev=a;
      for(const {p} of [...cuts,{p:b}]){
        if(keep((prev.x+p.x)/2,(prev.z+p.z)/2))next.set(prev,p);
        prev=p;
      }
    }
  }
  retain(boundary,(x,z)=>!inShop(x,z));
  retain(mask,(x,z)=>insideParcel(x,z,{points}));
  const result=[];
  while(next.size){
    let p=next.keys().next().value;
    const ring=[];
    while(next.has(p)){
      const a=p;ring.push(a);p=next.get(a);next.delete(a);
    }
    // Match the 28m² minimum in the source data, avoiding slivers inside a shop.
    if(p===ring[0]&&Math.abs(signedArea(ring))>=28)result.push(ring);
  }
  return result;
}

export function parcelRings(source,shops,access){
  const {points}=source;
  // The station arrival and the outdoor stage occupy their mapped lots.
  if(access.some(p=>insideParcel(p.x,p.z,source)))return [];
  let rings=[points];
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
  for(const p of points){
    minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);
    minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z);
  }
  for(const b of shops){
    const half=b.yaw?Math.hypot(b.w,b.d)/2:0;
    const u=half||b.w/2,v=half||b.d/2;
    if(b.x+u<minX||b.x-u>maxX||b.z+v<minZ||b.z-v>maxZ)continue;
    rings=rings.flatMap(ring=>subtractShop(ring,b));
  }
  return rings;
}
