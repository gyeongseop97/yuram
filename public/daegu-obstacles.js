// Static roadside obstacles in Daegu local metres. The same anchors that
// produce the near models feed this index; revisiting a tile is idempotent.
const cells=new Map(),items=[];
const bin=v=>Math.floor(v/12),key=(i,j)=>i*4096+j;
function add(x,z,y,X,Z,Y,r,h){
  if(!Number.isFinite(x+z+y+X+Z+Y+r+h)||r<=0||h<=0)return;
  const first=key(bin(Math.min(x,X)-r),bin(Math.min(z,Z)-r));
  const prior=cells.get(first);
  const existing=prior?.find(p=>p.x===x&&p.z===z&&p.X===X&&p.Z===Z&&p.y===y&&p.Y===Y&&p.r===r&&p.h===h);
  if(existing)return existing;
  const dx=X-x,dz=Z-z;
  const p={x,z,y,X,Z,Y,r,h,dx,dz,inv:1/(dx*dx+dz*dz||1),low:Math.min(y,Y)-.12,high:Math.max(y,Y)+h};
  items.push(p);
  for(let i=bin(Math.min(x,X)-r);i<=bin(Math.max(x,X)+r);i++){
    for(let j=bin(Math.min(z,Z)-r);j<=bin(Math.max(z,Z)+r);j++){
      const k=key(i,j);
      if(!cells.has(k))cells.set(k,[]);
      cells.get(k).push(p);
    }
  }
  return p;
}
export function registerRail(x,z,y,X,Z,Y,radius=.07,height=1.04){
  add(x,z,y,X,Z,Y,radius,height);
}
const props=new Map();
export const propKey=(x,z)=>Math.round(x*100)+"/"+Math.round(z*100);
export function propAt(x,z){return props.get(propKey(x,z));}
export function roadsideProp(kind,x,z,y,r,h){
  const p=add(x,z,y,x,z,y,r,h);
  if(p&&!p.kind){
    p.kind=kind;
    props.set(propKey(x,z),p);
  }
  return p;
}
export const fallen=new Set();
export function smash(p,vx,vz,at){
  if(!p?.kind||p.broken||!Number.isFinite(vx+vz+at))return false;
  const strength=p.kind==="tree"?Math.min(23,13+p.r*25):6;
  if(Math.hypot(vx,vz)<strength)return false;
  p.broken={at,vx,vz};
  fallen.add(p);
  return true;
}
export function registerTrunk(x,z,y,radius,height){
  add(x,z,y,x,z,y,radius,height);
}
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
function vertical(p,t,y,h){
  const base=p.y+t*(p.Y-p.y);
  return y<base+p.h&&y+h>base-.12;
}
export function obstacleAt(x,z,r,y){
  if(!items.length)return false;
  for(let i=bin(x-r);i<=bin(x+r);i++)for(let j=bin(z-r);j<=bin(z+r);j++){
    const list=cells.get(key(i,j));
    if(!list)continue;
    for(const p of list){
      if(p.broken)continue;
      const dx=x-p.x,dz=z-p.z,t=clamp((dx*p.dx+dz*p.dz)*p.inv,0,1);
      if((dx-t*p.dx)**2+(dz-t*p.dz)**2>=(r+p.r)**2)continue;
      if(typeof y==="function")y=y(x,z);
      if(vertical(p,t,y,1.55))return true;
    }
  }
  return false;
}

// Oriented vehicle rectangle vs a capsule. Check endpoints, crossings and
// the projection of each corner. Thin rails can't slip between tyre samples.
export function obstacleBox(x,z,heading,w,d,y){
  if(!items.length)return null;
  const a=heading*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const rx=Math.abs(c)*w+Math.abs(s)*d,rz=Math.abs(s)*w+Math.abs(c)*d;
  for(let i=bin(x-rx);i<=bin(x+rx);i++)for(let j=bin(z-rz);j<=bin(z+rz);j++){
    const list=cells.get(key(i,j));
    if(!list)continue;
    for(const p of list){
      if(p.broken||y>=p.high||y+1.5<=p.low)continue;
      const dx=p.x-x,dz=p.z-z,u=dx*c+dz*s,v=dx*s-dz*c,du=p.dx*c+p.dz*s,dv=p.dx*s-p.dz*c;
      if(Math.min(u,u+du)>w+p.r||Math.max(u,u+du)<-w-p.r||
        Math.min(v,v+dv)>d+p.r||Math.max(v,v+dv)<-d-p.r)continue;
      let best=Infinity,t=0,nx=0,nz=0;
      const check=q=>{
        const f=clamp(q,0,1),U=u+du*f,V=v+dv*f;
        const ax=U-clamp(U,-w,w),az=V-clamp(V,-d,d),l=ax*ax+az*az;
        if(l>=best||!vertical(p,f,y,1.5))return;
        best=l;t=f;nx=ax*c+az*s;nz=ax*s-az*c;
      };
      check(0);
      if(p.dx||p.dz){
        check(1);check(-(dx*p.dx+dz*p.dz)*p.inv);
        for(const k of [-1,1]){
          if(du)check((k*w-u)/du);
          if(dv)check((k*d-v)/dv);
          for(const l of [-1,1])check(((k*w-u)*du+(l*d-v)*dv)*p.inv);
        }
      }
      if(best>p.r*p.r)continue;
      if(best<1e-10){
        const q=clamp(-(dx*p.dx+dz*p.dz)*p.inv,0,1);
        nx=dx+q*p.dx;nz=dz+q*p.dz;
      }
      const norm=Math.hypot(nx,nz)||1;
      return {x:p.x+t*p.dx,z:p.z+t*p.dz,nx:nx/norm,nz:nz/norm,...(p.kind?{prop:p}:{})};
    }
  }
  return null;
}

// Worker only needs the newly streamed objects since its previous request.
export const obstacleCount=()=>items.length;
export function obstaclesSince(n){
  const data=new Float64Array(8*(items.length-n));
  for(let j=n;j<items.length;j++){
    const {x,z,y,X,Z,Y,r,h}=items[j];
    data.set([x,z,y,X,Z,Y,r,h],8*(j-n));
  }
  return data;
}
export function receiveObstacles(data){
  if(data)for(let i=0;i<data.length;i+=8)add(...data.subarray(i,i+8));
}
