import {Matrix4,Vector3} from "three";
import {fallen,propAt,smash} from "./daegu-obstacles.js";

// Retain only live tile instances. Keep healthy trees and lights in their
// original draw batches and copy transforms only when a collision happens.
const owners=new WeakMap();
export function bindProp(p,mesh,i){
  if(!p)return;
  let list=owners.get(mesh);
  if(!list){
    owners.set(mesh,list=[]);
    mesh.addEventListener("dispose",()=>{
      for(const part of list)part.p.parts.delete(part);
      list.length=0;
    });
  }
  const part={p,mesh,i};
  (p.parts??=new Set()).add(part);
  list.push(part);
}

const axis=new Vector3(),pivot=new Matrix4(),turn=new Matrix4(),out=new Matrix4();
function put(part,matrix){
  const {mesh,i}=part;
  mesh.setMatrixAt(i,matrix);
  mesh.instanceMatrix.addUpdateRange(i*16,16);
  mesh.instanceMatrix.needsUpdate=true;
}
export function animateProps({clock,peers},vehicles,refresh){
  for(const peer of peers){
    const hit=peer.daeguRide?.propHit;
    if(hit&&clock>=hit.at&&clock-hit.at<3000)smash(propAt(hit.x,hit.z),hit.vx,hit.vz,hit.at);
  }
  if(!fallen.size)return;
  let dirty=false;
  for(const p of fallen){
    const {at,vx,vz}=p.broken,age=Math.max(0,(clock-at)/1000),tree=p.kind==="tree";
    if(age>=(tree?20:12)&&!vehicles.some(q=>Math.abs((q.h??p.y)-p.y)<2.8&&
      Math.hypot(p.x-q.x,p.z-q.z)<(q.spec?.length??4.8)*.5+.8)){
      for(const part of p.parts??[])if(part.base){
        put(part,part.base);part.base=null;part.hidden=false;
      }
      fallen.delete(p);delete p.broken;dirty=true;
      continue;
    }
    const speed=Math.hypot(vx,vz),x=vx/speed,z=vz/speed;
    const force=Math.min(1,speed/42);
    axis.set(z,0,-x);
    for(const part of p.parts??[]){
      if(part.hidden)continue;
      if(!part.base){
        part.mesh.getMatrixAt(part.i,part.base=new Matrix4());
        dirty=true;
      }
      if(age>=3){
        part.hidden=true;put(part,out.makeScale(0,0,0));continue;
      }
      // Crown/fixture breaks away from the shaft as it flies forward.
      const top=part.base.elements[13]-p.y>p.h*.82;
      const scatter=top?Math.sin(part.i*17.37):0;
      const t=Math.min(1,age/(.78+force*.35+scatter*.09));
      const flight=(1-(1-t)**2)*(1.2+force*5.2+scatter*.7);
      const drift=scatter*t*(tree?1.7:.85);
      const bounce=Math.max(0,age-1.12);
      const y=t*(1-t)*(3+force*5+scatter)+.12*t+Math.abs(Math.sin(bounce*11))*.48*Math.exp(-5*bounce);
      const angle=Math.PI*.5*(1-(1-t)**1.6)-.072*Math.sin(bounce*11)*Math.exp(-4*bounce);
      turn.makeRotationAxis(axis,angle);
      const size=Math.min(1,(3-age)*1.6);
      out.makeTranslation(p.x+x*flight+z*drift,p.y+y,p.z+z*flight-x*drift)
        .multiply(turn).multiply(pivot.makeScale(size,size,size))
        .multiply(pivot.makeTranslation(-p.x,-p.y,-p.z)).multiply(part.base);
      put(part,out);
    }
  }
  if(dirty)refresh?.();
}