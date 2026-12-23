import {carRentals} from "./daegu-car.js";
import {surfaceAt} from "./daegu-art-grid.js";

// Game traffic calming at the exits of the off-street rental bays.
// Position the painted ridge and tyre contact samples in one metre frame.
const yards=new Set(["station","dureau","suseong","apsan"]);
export const humps=carRentals.filter(p=>yards.has(p.place)).map(lot=>{
  const a=lot.heading*Math.PI/180,s=Math.sin(a),c=Math.cos(a);
  return {x:lot.x+7*s,z:lot.z-7*c,s,c};
});
function height(u,v){
  if(Math.abs(u)>1.96||Math.abs(v)>.98)return 0;
  return .098*Math.min(1,(1.96-Math.abs(u))*5)*Math.cos(v*1.603)**2;
}
export function tyreRise(x,z){
  for(const h of humps){
    const dx=x-h.x,dz=z-h.z;
    if(dx*dx+dz*dz<5)return height(dx*h.c+dz*h.s,dx*h.s-dz*h.c);
  }
  return 0;
}
export function suspension(x,z,heading,spec,hintY){
  const angle=heading*Math.PI/180,s=Math.sin(angle),c=Math.cos(angle);
  const sx=s*spec.axle/2,sz=c*spec.axle/2,tx=c*(spec.width/2-.143),tz=s*(spec.width/2-.143);
  // Humps belong to the rental forecourt, never to a deck above it.
  const tyre=(x,z)=>{
    const rise=tyreRise(x,z);
    return rise&&hintY>surfaceAt(x,z)+1?0:rise;
  };
  const lift=(x,z)=>(tyre(x+tx,z+tz)+tyre(x-tx,z-tz))*.5;
  const front=lift(x+sx,z-sz),rear=lift(x-sx,z+sz);
  return {front,rear,heave:(front+rear)*.5,pitch:(rear-front)/spec.axle};
}
export function buildHumps(T,parent){
  const meshes=[];
  for(const h of humps){
    const xyz=[],rgb=[],indices=[];
    for(let i=0;i<10;i++){
      const color=new T.Color(i%2?0xfcf7db:0xffb930);
      for(let j=0;j<=10;j++)for(let k=0;k<=1;k++){
        const u=(i+k-5)*.392,v=(j-5)*.196;
        const dx=h.c*u+h.s*v,dz=h.s*u-h.c*v;
        const n=xyz.length/3;
        xyz.push(dx,surfaceAt(h.x+dx,h.z+dz)+.037+height(u,v),dz);
        rgb.push(color.r,color.g,color.b);
        if(j&&k)indices.push(n-3,n-2,n-1,n-1,n-2,n);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
    g.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
    g.setIndex(indices);g.computeVertexNormals();
    const mesh=new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
    mesh.position.set(h.x,0,h.z);mesh.name="과속방지턱";mesh.receiveShadow=true;
    parent.add(mesh);meshes.push(mesh);
  }
  return eye=>{for(const m of meshes)m.visible=m.position.distanceToSquared(eye)<105**2;};
}
