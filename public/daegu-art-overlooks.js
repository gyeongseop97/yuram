import * as T from "three";
import {cablePoint} from "./daegu-travel.js";
import {surfaceAt} from "./daegu-art-grid.js";

const iron=0x2f4146,steel=0x699099,pearl=0xe0e6dc,red=0xb64437,
  wood=0x925533,amber=0xffc57a;

function support(k,x,z,width,depth,topY,yaw){
  const f=k.frame(x,z,yaw),h=Math.max(.1,topY-f.base),segments=Math.max(1,Math.ceil(h/7.2));
  for(const s of [-1,1]){
    for(const t of [-1,1]){
      const u=s*width*.5,v=t*depth*.5,a=f.at(u,v);
      const start=surfaceAt(a.x,a.z)-f.base-.32;
      f.mass(u,(h+start)/2,v,.246,Math.max(.21,h-start),.246,steel);
      f.mass(u,start+.426,v,.78,.895,.78,0xb9b9ae);
    }
    for(let j=0;j<segments;j++){
      const y=j*h/segments,top=(j+1)*h/segments;
      for(const sign of [-1,1]){
        k.far.beam(f.point(sign*width*.5,y,s*depth*.5),f.point(-sign*width*.5,top,s*depth*.5),.068,steel);
        k.far.beam(f.point(s*width*.5,y,sign*depth*.5),f.point(s*width*.5,top,-sign*depth*.5),.068,steel);
      }
      f.mass(s*width*.5,top,0,.205,.213,depth,iron);
      f.mass(0,top,s*depth*.5,width,.213,.205,iron);
    }
  }
}

// The moving cabin uses exactly the same sag function and attachment height.
function cable(k){
  let previous;
  const a=cablePoint(0),b=cablePoint(1),axis=Math.atan2(b.x-a.x,b.z-a.z);
  const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/4);
  for(let i=0;i<=n;i++){
    const p=cablePoint(i/n),q={x:p.x,y:p.h+3.75,z:p.z};
    if(previous)k.far.beam(previous,q,.042,iron);
    previous=q;
  }
  for(const t of [.19,.42,.66,.85]){
    const p=cablePoint(t),f=k.frame(p.x,p.z,axis,p.h),pier=f.at(-4.1,0);
    support(k,pier.x,pier.z,1.74,2.31,p.h+4.16,axis);
    f.mass(-1.722,4.25,0,6.66,.28,.871,iron);
    f.mass(0,3.902,0,.43,.28,.826,steel);
    k.far.beam(f.point(-3.95,1.68,0),f.point(-.84,4.17,0),.105,steel);
  }
  for(const t of [0,1]){
    const p=cablePoint(t),yaw=axis+(t?Math.PI:0),f=k.frame(p.x,p.z,yaw,p.h);
    support(k,p.x,p.z,10.83,7.54,p.h-.42,yaw);
    f.mass(0,-.291,0,13,.51,9.68,iron);
    f.mass(0,-.083,0,13.12,.141,9.83,wood);
    f.mass(0,4.401,-1,13.59,.313,8.12,steel);
    f.mass(0,4.595,-1,13.77,.161,8.31,red);
    f.mass(0,3.985,-3,.46,.51,4.12,iron);
    for(const s of [-1,1]){
      const u=5.47*s;
      f.mass(u,2.165,-1,.264,4.33,.251,pearl);
      f.mass(u,2.165,2.64,.264,4.33,.251,pearl);
      k.far.beam(f.point(u,3.14,2.62),f.point(u-s*1.37,4.28,2.63),.069,pearl);
      f.mass(s*6.43,.831,0,.086,.084,9.63,iron);
      f.mass(s*4.212,.831,4.79,4.466,.084,.083,iron);
      for(let i=0;i<=6;i++)f.pole(s*6.43,.391,4.76-i*1.58,.046,.849,iron);
      for(let i=0;i<=3;i++)f.pole(s*(2+i*1.48),.391,4.79,.047,.849,iron);
      f.lamp(u*.66,4.17,-.43,.172,.126,5.83,amber);
    }
    f.mass(0,1.81,-4.14,12,3.63,1.33,iron);
    f.panel(0,1.68,-3.451,11.59,2.73,0x8bc0d2,7,1);
    f.sign(0,2.91,-3.419,5.31,.84,t?"앞산 전망대":"앞산 케이블카","A P S A N    ·    D A E G U",3);
  }
}

function towerLanding(k,tower){
  const f=k.frame(tower.x,tower.z);
  for(const s of [-1,1]){
    const u=s*1.385;
    f.mass(u,54.133,17.48,.147,108.25,.213,steel);
    f.mass(u,54.133,17.381,.072,108.25,.051,pearl);
    for(let j=0;j<=9;j++){
      const y=j*10.317+5.4;
      f.mass(u,y,10.196,.153,.188,14.58,iron);
      k.far.beam(f.point(u,y-4.13,3.37),f.point(u,y,16.84),.073,steel);
    }
    f.mass(s*5.297,107.645,16.244,6.59,.51,7.98,iron);
    f.mass(s*5.297,107.955,16.244,6.59,.103,7.98,pearl);
    f.mass(s*5.297,108.941,20.168,6.63,.082,.099,iron);
    f.mass(s*8.519,108.941,16.11,.094,.092,8.19,iron);
    for(let i=0;i<7;i++)f.pole(s*(2.18+i*1.048),108.46,20.168,.043,.934,iron);
    for(let i=0;i<7;i++)f.pole(s*8.52,108.46,19.912-i*1.108,.043,.934,iron);
    k.far.beam(f.point(0,97.83,6.24),f.point(s*7.24,107.48,19.338),.291,pearl);
  }
  f.mass(0,107.689,14.34,4.05,.636,4.43,pearl);
  f.mass(0,107.689,19.93,4.05,.636,.69,pearl);
  f.mass(0,108.941,20.168,4.13,.082,.099,iron);
  f.mass(0,3.647,15.79,4.52,.91,.277,iron);
  f.sign(0,3.647,15.946,4.318,.811,"83타워 전망대","S K Y   D E C K",9);
}

function lift(root,tower){
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.46}),16);
  const q=new T.Object3D(),color=new T.Color();
  let count=0;
  function piece(x,y,z,w,h,d,c){
    q.position.set(x,y,z);q.scale.set(w,h,d);q.updateMatrix();
    mesh.setMatrixAt(count,q.matrix);mesh.setColorAt(count++,color.set(c));
  }
  piece(0,-.132,0,3.76,.228,2.898,iron);
  piece(0,-.032,0,3.77,.058,2.906,pearl);
  piece(0,.842,1.351,3.64,.064,.077,steel);
  for(const s of [-1,1]){
    piece(s*1.787,.827,0,.071,.063,2.73,steel);
    piece(s*1.787,.411,1.35,.069,.842,.064,steel);
    piece(s*1.787,.411,-1.35,.069,.842,.064,steel);
    piece(s*1.787,.37,0,.073,.042,2.73,iron);
  }
  const home=surfaceAt(tower.x,tower.z)+.03;
  mesh.count=count;root.add(mesh);mesh.position.set(tower.x,home,tower.z+18);
  return state=>{
    const ride=state.me?.daeguRide;
    mesh.position.y=ride?.kind==="tower"?ride.h:home;
  };
}

export function overlooks(root,k,buildings){
  cable(k);
  const tower=buildings.find(b=>b.kind==="tower");
  towerLanding(k,tower);
  return lift(root,tower);
}
