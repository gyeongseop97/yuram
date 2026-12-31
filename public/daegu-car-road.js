import {carRentals} from "./daegu-car.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {pavementRise} from "./daegu-sidewalk.js";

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
function tyreContact(x,z,hintY){
  return tyreRise(x,z)+pavementRise(x,z,hintY);
}
export function suspension(x,z,heading,spec,hintY){
  // Neither raised footways nor humps belong to the deck overhead.
  if(Number.isFinite(hintY)&&hintY>surfaceAt(x,z)+.18)return flat;
  const angle=heading*Math.PI/180,s=Math.sin(angle),c=Math.cos(angle);
  const sx=s*spec.axle/2,sz=c*spec.axle/2,tx=c*(spec.width/2-.143),tz=s*(spec.width/2-.143);
  // At an oblique kerb one tyre rises first. The body rides on the mean
  // of the four contacts; each wheel retains its own vertical travel.
  const fl=tyreContact(x+sx-tx,z-sz-tz,hintY),fr=tyreContact(x+sx+tx,z-sz+tz,hintY);
  const rl=tyreContact(x-sx-tx,z+sz-tz,hintY),rr=tyreContact(x-sx+tx,z+sz+tz,hintY);
  const centre=pavementRise(x,z,hintY);
  if(!(fl||fr||rl||rr||centre))return flat;
  const front=(fl+fr)/2,rear=(rl+rr)/2,lift=(front+rear)*.5;
  return {fl,fr,rl,rr,front,rear,lift,heave:lift-centre,pitch:(rear-front)/spec.axle,
    bank:(fl+rl-fr-rr)*.5/(spec.width-.286)};
}
const flat={fl:0,fr:0,rl:0,rr:0,front:0,rear:0,lift:0,heave:0,pitch:0,bank:0};
// Short-travel sports suspension settles faster than the longer stroke of
// an off-roader. Integrate at most a quarter-second after tab restoration.
export function bodyHeave(car,axle,dt,fresh){
  const target=axle?.lift??0;
  if(fresh||!axle||car.lift==null){car.lift=target;car.spring=0;return target;}
  if(Math.abs(target-car.lift)<.00005&&Math.abs(car.spring)<.0005){
    car.lift=target;car.spring=0;return target;
  }
  const stiffness=car.spec.stiffness;
  const omega=19+10*stiffness,drag=omega*(1.13+.25*stiffness);
  for(let left=Math.min(.25,dt);left>0;left-=1/120){
    const h=Math.min(left,1/120);
    car.spring+=((target-car.lift)*omega*omega-car.spring*drag)*h;
    car.lift+=car.spring*h;
  }
  // Unsprung axle motion still reaches the body on sharp kerbs.
  return target*.4+car.lift*.6;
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
        xyz.push(dx,surfaceAt(h.x+dx,h.z+dz)+pavementRise(h.x+dx,h.z+dz)+.037+height(u,v),dz);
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
