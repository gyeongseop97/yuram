import * as T from "three";
import {railStations,liftPose} from "./daegu-railway.js";

// Shared dimensions for the permanent shafts, holes in the floors and motion.
// The cabin has a fixed horizontal position even during approach and exit.
export function liftShafts(p){
  const shafts=p.entrances.map((e,entry)=>({...e,entry,w:2.94,d:3,low:e.h,high:p.hall}));
  for(const sign of [-1,1]){
    const u=sign>0?3:-7.38,v=20*sign;
    shafts.push({sign,u,v,x:p.x+p.c*u+p.s*v,z:p.z-p.s*u+p.c*v,
      yaw:p.yaw+(sign>0?Math.PI:0),w:2.42,d:2.7,low:p.hall,high:p.h+.08});
  }
  return shafts;
}

// The entire visible bank (two stops per shaft, two telescoping leaves per
// side) shares a single instanced draw. No idle matrix uploads between trips.
export function buildLifts(group){
  const batch=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({
    roughness:.41,metalness:.23,emissive:0x111516
  }),256);
  batch.visible=false;batch.frustumCulled=false;batch.receiveShadow=true;
  group.add(batch);
  const o=new T.Object3D(),color=new T.Color(),stations=railStations.map(p=>({p,shafts:liftShafts(p)}));
  let previous=null;
  function draw(s,y,open){
    const c=Math.cos(s.yaw),t=Math.sin(s.yaw),w=s.w-.24,d=s.d-.24;
    const box=(x,h,z,a,b,l,tint)=>{
      o.position.set(s.x+c*x+t*z,h,s.z-t*x+c*z);
      o.scale.set(a,b,l);o.rotation.y=s.yaw;o.updateMatrix();
      batch.setMatrixAt(batch.count,o.matrix);batch.setColorAt(batch.count++,color.setHex(tint));
    };
    box(0,y-.061,0,w,.121,d,0xa9aba6);
    box(0,y+2.479,0,w,.079,d,0xdeddd0);
    box(0,y+2.423,0,w-.44,.044,d-.44,0xfff5ce);
    box(0,y+.964,-d/2+.032,w-.096,.065,.052,0xc3b389);
    for(const side of [-1,1]){
      box(side*(w/2-.035),y+.964,0,.052,.065,d-.122,0xc3b389);
      for(const base of [s.low,s.high]){
        const slide=Math.abs(base-y)<.126?open:0;
        for(let j=0;j<2;j++){
          const x=side*(.19+.38*j+(.754-.374*j)*slide),z=s.d/2-.028-j*.053;
          box(x,base+1.161,z,.377,2.318,.048,0xb0bdc3);
          for(const face of [-1,1]){
            box(x,base+1.458,z+.025*face,.317,1.284,.003,0x3b5565);
            box(x,base+1.111,z+.027*face,.345,.047,.003,0xffbc36);
          }
        }
      }
    }
  }
  return (state,camera)=>{
    const {x,z}=camera.position;
    let nearest=null,min=205**2;
    for(const station of stations){
      const r=(station.p.x-x)**2+(station.p.z-z)**2;
      if(r<min){nearest=station;min=r;}
    }
    if(!nearest){batch.visible=false;previous=null;return;}
    const {p,shafts}=nearest;
    const assign=(person)=>{
      const r=person?.daeguRide;
      if(r?.kind!=="lift"||r.from!==p.id)return;
      const pose=liftPose(r,state.clock);
      if(!pose||pose.done)return;
      const s=shafts.find(a=>a.sign?pose.stage==="upper"&&a.sign===r.sign:
        pose.stage==="street"&&a.entry===(r.entry??0));
      if(s&&!s.pose)s.pose=pose;
    };
    // Give the local passenger priority if two independently timed peers
    // call the same cabin. Separate shafts still operate concurrently.
    assign(state.me);
    for(const peer of state.peers)assign(peer);
    const moving=shafts.some(s=>s.pose);
    if(!moving&&previous===p)return;
    batch.count=0;
    for(const s of shafts){
      const y=Math.max(s.low,Math.min(s.high,s.pose?.h??s.low));
      draw(s,y,Math.max(0,Math.min(1,s.pose?.doors??0)));
      s.pose=null;
    }
    batch.instanceMatrix.needsUpdate=true;
    if(batch.instanceColor)batch.instanceColor.needsUpdate=true;
    batch.visible=true;previous=moving?null:p;
  };
}
