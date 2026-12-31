import {daeguOrigin} from "./region-coordinates.js";
import * as T from "three";
import {cabinSeat,carSpec} from "./daegu-car.js";
const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};

// Derive the animation from the confirmed seat change. No extra pose
// packets, collision offsets or timers that can strand a rider.
export function doorTimeline(){
  const history=new Map(),moving=new Map(),vehicles=new Map();
  function tick(state){
    const now=state.clock??Date.now(),seen=new Set();
    vehicles.clear();
    for(const p of [state.me,...state.peers]){
      const id=p.id??"self",r=p.daeguRide?.kind==="car"?p.daeguRide:null;
      seen.add(id);
      const prev=history.get(id);
      if(prev&&!!prev.ride!==!!r&&now-prev.time<850){
        const ride=r||prev.ride,spec=carSpec(ride.model),seat=ride.seat??0;
        const owner=ride.driver||id,foot=r?prev:p,vehicle=r?p:prev;
        if(Math.hypot(foot.x-vehicle.x,foot.y-vehicle.y)<5&&Math.hypot(p.vx||0,p.vy||0)<3)
          moving.set(id,{owner,seat,ride,spec,enter:!!r,at:now,x:vehicle.x,y:vehicle.y,
            heading:vehicle.heading,fx:foot.x,fy:foot.y});
      }
      history.set(id,{ride:r,time:now,x:p.x,y:p.y,heading:p.heading});
      const m=moving.get(id);if(!m)continue;
      const t=(now-m.at)/920;
      if(t>=1||t<0||Math.hypot(p.x-m.x,p.y-m.y)>5){moving.delete(id);continue;}
      const seated=m.enter?t:1-t;
      m.open=ease(seated/.27)*(1-ease((seated-.7)/.3));
      m.travel=ease((seated-.225)/.508);
      m.approach=ease(seated/.286);
      if(!vehicles.has(m.owner))vehicles.set(m.owner,[]);
      vehicles.get(m.owner).push(m);
    }
    for(const id of history.keys())if(!seen.has(id)){history.delete(id);moving.delete(id);}
  }
  function pose(p,model,first){
    const m=moving.get(p.id??"self");if(!m||first)return;
    const {spec,travel,approach}=m,chair=cabinSeat(m.ride),a=m.heading*Math.PI/180;
    const s=Math.sin(a),c=Math.cos(a),side=Math.sign(chair.x);
    const car=m.enter?p:m,x=car.x-daeguOrigin.x,z=car.y-daeguOrigin.y;
    const out=side*(spec.width*.5+.35);
    const fx=(m.enter?m.fx:p.x)-daeguOrigin.x,fz=(m.enter?m.fy:p.y)-daeguOrigin.y;
    const ox=T.MathUtils.lerp(fx,x-out*c+chair.z*s,approach);
    const oz=T.MathUtils.lerp(fz,z-out*s-chair.z*c,approach);
    const g=model.group;
    g.position.x=T.MathUtils.lerp(ox,x-chair.x*c+chair.z*s,travel);
    g.position.z=T.MathUtils.lerp(oz,z-chair.x*s-chair.z*c,travel);
    g.position.y+=.067*Math.sin(travel*Math.PI);
    // A root tilt is transient. Never integrate it into the next walking frame.
    model.doorYaw=g.rotation.y;
    g.rotation.set(-.14*Math.sin(travel*Math.PI),model.doorYaw-side*1.18*approach*(1-travel),0,"YXZ");
  }
  return {tick,pose,vehicles};
}

// Clip the existing painted panels and glass at the hinges only on first
// use. Restore the original single mesh once the door latches.
const cuts=new WeakMap();
function split(g,planes){
  const {position,normal,color}=g.attributes,idx=g.index?.array??Array.from({length:position.count},(_,i)=>i);
  // Preserve indices for untouched triangles. Only faces crossing a seam
  // need extra vertices, and both halves reuse the same attribute buffers.
  const door=[],shell=[],extra=[],base=position.count;
  const coord=(i,j)=>i<base?position.array[i*3+j]:extra[i-base][j];
  function vertex(i){
    if(i>=base)return extra[i-base];
    return [position.getX(i),position.getY(i),position.getZ(i),normal.getX(i),normal.getY(i),normal.getZ(i),color.getX(i),color.getY(i),color.getZ(i)];
  }
  function fan(poly,target){
    for(let j=2;j<poly.length;j++)target.push(poly[0],poly[j-1],poly[j]);
  }
  triangles:for(let i=0;i<idx.length;i+=3){
    const x=idx[i],y=idx[i+1],z=idx[i+2];
    let all=true;
    for(let j=0;j<planes.length;j++){
      const plane=planes[j],k=plane[0],sign=plane[1],bound=plane[2];
      const count=Number((coord(x,k)-bound)*sign>=0)+Number((coord(y,k)-bound)*sign>=0)+Number((coord(z,k)-bound)*sign>=0);
      if(!count){shell.push(x,y,z);continue triangles;}
      if(count<3)all=false;
    }
    if(all){door.push(x,y,z);continue;}
    let poly=[x,y,z];
    for(const [axis,sign,bound] of planes){
      const inside=[],outside=[];
      let a=poly.at(-1),h=sign*(coord(a,axis)-bound);
      for(const b of poly){
        const k=sign*(coord(b,axis)-bound);
        if((h>=0)!==(k>=0)){
          const t=h/(h-k),end=vertex(b),cut=base+extra.length;
          extra.push(vertex(a).map((v,j)=>v+(end[j]-v)*t));
          inside.push(cut);outside.push(cut);
        }
        (k>=0?inside:outside).push(b);a=b;h=k;
      }
      fan(outside,shell);poly=inside;
      if(poly.length<3)break;
    }
    fan(poly,door);
  }
  const buffers=[position,normal,color].map((attr,j)=>{
    const data=new Float32Array(3*(base+extra.length));
    data.set(attr.array);
    for(let i=0;i<extra.length;i++)for(let k=0;k<3;k++)data[3*(base+i)+k]=extra[i][3*j+k];
    return new T.BufferAttribute(data,3);
  });
  return [shell,door].map(index=>{
    const geo=new T.BufferGeometry();
    for(const [i,key] of ["position","normal","color"].entries())geo.setAttribute(key,buffers[i]);
    geo.setIndex(index);
    return geo;
  });
}
const paneCuts=new WeakMap();
// A single merged mesh remains sufficient when the occupants agree. Only
// split the two sides and centre pillars for independently lowered windows.
function separatePanes(glass,v,source){
  let sections=paneCuts.get(source);
  if(!sections){
    // split() returns outside first. Model +X is on the driver's side.
    const [right,left]=split(source,[[0,1,0]]);
    if(v.capacity===2)sections=[left,right];
    else{
      const seam=[[2,1,v.doorMid??-.344]];
      const [lr,lf]=split(left,seam),[rr,rf]=split(right,seam);
      sections=[lf,rf,lr,rr];
    }
    paneCuts.set(source,sections);
  }
  return sections.map((part,i)=>{
    const pane=new T.Mesh(part,glass.material);
    pane.name="side-window-"+i;
    pane.scale.y=glass.scale.y;
    return pane;
  });
}
export function hingedPanels(group,v,panels){
  let active="",nodes=[],panes;
  const originals=panels.map(m=>m.geometry);
  return function animate(changes,occupied=0,open=0,dt=.016){
    const key=changes?.map(e=>e.seat).sort().join()??"";
    if(key!==active){
      for(const n of nodes){group.remove(n.pivot);for(const g of n.privateBuffers)g.dispose();}
      nodes=[];active=key;
      panels.forEach((m,i)=>m.geometry=originals[i]);
      for(const event of changes??[]){
        const seat=event.seat,sign=seat%2?-1:1;
        const front=v.doorFront??(v.capacity===2?.65:Math.min(v.axle-v.tyre-.065,.82));
        const splitZ=v.doorMid??(v.capacity===2?-.68:-.344);
        const z=seat>1?splitZ:front,end=seat>1?-v.axle+v.tyre+.106:splitZ;
        const pivot=new T.Group(),privateBuffers=[];
        pivot.position.set(sign*(v.W-.076),0,z);group.add(pivot);
        panels.forEach((mesh,i)=>{
          const offset=mesh.position.y,g=mesh.geometry;
          const planes=[[0,sign,sign*(v.W-(i===2?.287:.185))],[2,-1,z],[2,1,end],
            [1,1,(v.lip??.175)+.108-offset],[1,-1,(i===2?v.roofY-.042:v.belt-.009)-offset]];
          const cacheable=g===originals[i];
          let map=cuts.get(g);
          if(!map&&cacheable)cuts.set(g,map=new Map());
          let pair=map?.get(seat);
          if(!pair){
            pair=split(g,planes);
            if(cacheable)map.set(seat,pair);else privateBuffers.push(...pair);
          }
          mesh.geometry=pair[0];
          const leaf=new T.Mesh(pair[1],mesh.material);
          leaf.position.copy(mesh.position).sub(pivot.position);leaf.receiveShadow=mesh.receiveShadow;
          pivot.add(leaf);
        });
        nodes.push({pivot,seat,sign,privateBuffers});
      }
    }
    for(const n of nodes){
      const m=changes.find(e=>e.seat===n.seat);
      n.pivot.rotation.y=-n.sign*1.07*(m?.open??0);
      const pane=n.pivot.children[2];pane.visible=panels[2].visible;pane.scale.y=panels[2].scale.y;
    }
    const glass=panels[2];
    if(occupied&&!panes)panes=separatePanes(glass,v,originals[2]);
    if(!panes)return;
    let independent=false;
    for(let i=0;i<panes.length;i++){
      const own=occupied&(1<<i),pane=panes[i];
      const target=own?((open&(1<<i)) ? .001 : 1):glass.scale.y;
      pane.scale.y+=Math.max(-dt*1.72,Math.min(dt*1.72,target-pane.scale.y));
      if(Math.abs(pane.scale.y-glass.scale.y)>.001)independent=true;
    }
    if(!independent){
      for(const p of panes)if(p.parent)p.removeFromParent();
      return;
    }
    glass.visible=false;
    for(const n of nodes)n.pivot.children[2].visible=false;
    for(let i=0;i<panes.length;i++){
      const pivot=nodes.find(n=>n.seat===i)?.pivot,pane=panes[i],holder=pivot??group;
      if(pane.parent!==holder)holder.add(pane);
      pane.position.copy(glass.position);
      if(pivot)pane.position.sub(pivot.position);
      pane.visible=pane.scale.y>.01;
    }
  };
}
