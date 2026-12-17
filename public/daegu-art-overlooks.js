import * as T from "three";
import {buildCable} from "./daegu-cable-scene.js";
import {surfaceAt} from "./daegu-art-grid.js";

const iron=0x2f4146,steel=0x699099,pearl=0xe0e6dc;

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
  const updateCable=buildCable(root,k);
  const tower=buildings.find(b=>b.kind==="tower");
  towerLanding(k,tower);
  const updateLift=lift(root,tower);
  return (state,camera)=>{
    updateLift(state);
    updateCable(state,camera);
  };
}
