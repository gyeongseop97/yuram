import * as T from "three";
import {isElectric} from "./daegu-car.js";
import {serviceTime as stage,serviceNear} from "./vehicle-service.js";
import {daeguPoint} from "./region-coordinates.js";
import {surfaceAt} from "./daegu-art-grid.js";

const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
// The island positions must follow the forecourt in daegu-west-scene.js.
// The supply line attaches to the actual dispenser on the working side.
function dispenser({x,z}){
  let best=Infinity,pump=null;
  const p=serviceNear({x,z});
  if(p){
    for(const offset of [-9,-3,3,9]){
      const u=p.x+offset,r=(x-u)**2+(z-p.z)**2;
      if(r>=best)continue;
      best=r;
      pump={x:u+(x<u?-.55:.55),z:p.z,y:surfaceAt(u,p.z)+1.75};
    }
  }
  return pump;
}
// Single batched tool for the hose, fittings and hand tools. Replace only
// matrices and colours; there is no per-frame rebuilding of tube geometry.
function tools(){
  const group=new T.Group();
  group.name="주유소 · 작업 도구";
  function batch(geometry,n){
    const m=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({roughness:.5,metalness:.13}),n);
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.count=0;
    group.add(m);return m;
  }
  const metal=batch(new T.CylinderGeometry(1,1,1,10),36);
  const foam=batch(new T.IcosahedronGeometry(1,0),128);
  const up=new T.Vector3(0,1,0),tmp=new T.Object3D(),color=new T.Color();
  function write(mesh,hex){
    tmp.updateMatrix();
    mesh.setMatrixAt(mesh.count,tmp.matrix);mesh.setColorAt(mesh.count++,color.setHex(hex));
  }
  function line(x,y,z,X,Y,Z,r,hex){
    const dx=X-x,dy=Y-y,dz=Z-z,d=Math.hypot(dx,dy,dz);
    tmp.position.set((x+X)*.5,(y+Y)*.5,(z+Z)*.5);
    tmp.scale.set(r,d+.002,r);
    tmp.quaternion.setFromUnitVectors(up,axis.set(dx,dy,dz).normalize());
    write(metal,hex);
  }
  const axis=new T.Vector3();
  function drop(x,y,z,r,stretch,hex){
    tmp.position.set(x,y,z);tmp.scale.set(r,r*stretch,r);
    tmp.quaternion.identity();write(foam,hex);
  }
  function finish(){
    for(const m of [metal,foam]){
      m.visible=m.count>0;
      if(m.visible)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
    }
  }
  return {group,begin(){metal.count=foam.count=0;},line,drop,finish};
}
const rubber=0x192730,steel=0xb6c4cb,amber=0xffa51b;
function hose(line,pump,x,y,z,s){
  let a=pump.x,b=pump.y,c=pump.z;
  for(let j=1;j<=18;j++){
    const f=j/18,g=1-f;
    const u=g*pump.x+f*x+s*.42*Math.sin(f*Math.PI);
    const v=Math.max(.047+.17*(1-ease((f-.24)/.21)),g*pump.y+f*y-5.85*f*g);
    const w=g*pump.z+f*z;
    line(a,b,c,u,v,w,.023,rubber);
    a=u;b=v;c=w;
  }
}
function washMist(drop,x,y,z,s,t,power){
  for(let i=0;i<120;i++){
    const f=(i*.618034+t*1.38)%1,v=Math.sin(i*43),u=Math.cos(i*51);
    if(i<68){
      // Water falls off the brush with a brief fan of fine droplets.
      const h=y+.61*f*(1+v)-1.66*f*f;
      if(h>.025)drop(x+s*(.06+.32*f*(1+u)),h,z+f*.58*v,.014*power,1+3*f,0x8fd9ff);
    }else drop(x+s*(.018+.057*u),y+v*.16-f*.19,z+.19*u+.053*Math.sin(i),
      (.018+.05*(1-f))*power,1.1,i%3?0xf4fbff:0xc7eeff);
  }
}

function createCrew(parent,walkers){
  const worker=walkers.create(0x126790,null,null,"service-crew");
  const actor={look:{outfit:"overalls",hair:"crop",topColor:"#1789a8",pantsColor:"#203049",
    hairColor:"black",eyes:"gentle"},character:"man",running:false,wave:0};
  worker.group.name="주유소 직원";
  const {group,line,drop,begin,finish}=tools(),target=new T.Vector3(),supply=new T.Vector3();
  const hide=()=>{worker.group.visible=group.visible=false;};
  parent.add(worker.group,group);hide();
  // Keep the palms locked to each grip through the walk, reach and return.
  function grip(hand,x,y,z){
    if(!worker.chest||!walkers.gripTool)return;
    target.set(x,y,z).applyMatrix4(group.matrixWorld);
    walkers.gripTool(worker,hand,worker.chest.worldToLocal(target));
  }
  function draw(car,kind,t,clock,ev,crew){
    const {width,axle,length,seatY}=car.spec,W=width*.5;
    const {pump,previous}=crew,delta=Math.max(.001,Math.min(.16,(clock-previous)/1000));
    const yaw=car.group.rotation.y,C=Math.cos(yaw),S=Math.sin(yaw),base=car.group.position;
    group.visible=true;group.position.copy(base);group.rotation.y=yaw;
    group.updateWorldMatrix(true,false);begin();
    const dx=pump.x-base.x,dz=pump.z-base.z;
    supply.set(dx*C-dz*S,pump.y-base.y,dz*C+dx*S);
    const s=supply.x<0?-1:1,fuel=kind==="fuel",wash=kind==="wash";
    const approach=ease(t/.2)*ease((1-t)/.18);
    const work=ease((t-.17)/.09)*ease((.85-t)/.085);
    const phase=stage[kind]*t*.001;
    const sweep=wash?Math.sin(t*15.71)*work*length*.28:0;
    const job=fuel?-axle*.5-.19:wash?sweep:axle*.5;
    const offset=Math.max(-2.3,Math.min(2.3,supply.z-job));
    const reach=Math.max(.12,Math.min(1.35,Math.abs(supply.x)-W-.92));
    const wx=s*(W+.57+(1-approach)*reach);
    const wz=job+(1-approach)*offset;
    const x=base.x+C*wx+S*wz,z=base.z-S*wx+C*wz;
    const floor=surfaceAt(x,z);
    Object.assign(actor,daeguPoint({x,z}));
    actor.heading=(Math.PI-yaw+s*Math.PI*.5)*180/Math.PI;
    actor.stepping=approach<.99||wash&&Math.abs(Math.cos(t*15.71)*work)>.17;
    walkers.update(worker,actor,{clock,now:clock,delta,turnEase:1,floor});
    if(worker.chest)worker.chest.rotation.x+=work*(fuel?.063:wash?.19:.45);
    const toolX=wx+s*(-.365-.056*work);
    const y=.791+work*(fuel?seatY-.525:wash?.15+.22*Math.cos(phase*11):-.288);
    const tip=s*(W-.052)+(toolX-s*.19-s*(W-.052))*(1-work);
    if(fuel){
      const accent=ev?0x18cfcb:0xff8b20;
      // A contrasting plug and lock collar for the EV, a thinner bent
      // metal spout and trigger guard on the liquid-fuel nozzle.
      line(tip-s*.06,y,wz,toolX,y+.044,wz,ev?.049:.021,steel);
      line(toolX-s*.085,y+.035,wz,toolX+s*.055,y+.035,wz,.055,accent);
      line(toolX+s*.018,y+.03,wz,toolX+s*.087,y-.137,wz,.027,rubber);
      line(toolX+s*.087,y-.137,wz,toolX+s*.071,y-.18,wz,.036,steel);
      line(toolX-s*.056,y+.018,wz,toolX-s*.028,y-.115,wz,.014,accent);
      line(toolX-s*.028,y-.115,wz,toolX+s*.075,y-.115,wz,.012,accent);
      hose(line,supply,toolX+s*.071,y-.18,wz,s);
      grip(0,toolX+s*.047,y-.046,wz);
      grip(1,toolX-s*.049,y+.032,wz+s*.035);
    }else if(wash){
      const q=wz+.12*Math.sin(phase*13)*work;
      line(tip,y,q,tip+s*.075,y,q,.132,0xf4fbff);
      line(tip+s*.075,y,q,tip+s*.099,y,q,.116,0x0994a9);
      line(tip+s*.099,y,q,toolX+s*.155,y-.077,wz,.025,steel);
      line(toolX+s*.155,y-.077,wz,toolX+s*.178,y-.089,wz,.037,rubber);
      if(work>.001)washMist(drop,tip+s*.063,y,q,s,phase,work);
      grip(0,toolX+s*.132,y-.073,wz);
      grip(1,tip+s*.105,y,q);
    }else{
      // Powered socket on the front wheel, with a visible ratchet stroke.
      const a=work*.9*Math.sin(phase*12),gy=y+.205*Math.cos(a),gz=wz+.205*Math.sin(a);
      line(tip,y,wz,toolX,y,wz,.032,steel);
      line(toolX-s*.056,y,wz,toolX+s*.061,y,wz,.063,amber);
      line(toolX,y,wz,toolX+s*.05,gy,gz,.021,steel);
      line(toolX+s*.05,gy,gz,toolX+s*.057,gy+.074*Math.cos(a),gz+.074*Math.sin(a),.034,rubber);
      grip(0,toolX+s*.05,gy,gz);
      grip(1,toolX-s*.024,y,wz);
    }
    finish();
  }
  return {hide,draw};
}
export function serviceEffects(parent,walkers){
  let eye,limit;
  const crews=[];
  return {
    begin(camera,quality){
      eye=camera;limit=quality==="low"?20:40;
      for(const c of crews)c.used=false;
    },
    show(car,ride,time,local){
      const {kind,at}=ride.service,age=time-at;
      if(!walkers?.create||!(age>=0&&age<stage[kind]))return;
      if(!local&&eye.distanceToSquared(car.group.position)>limit*limit)return;
      let c=crews.find(s=>s.at===at&&s.car===car);
      if(!c){
        const pump=dispenser(car.group.position);
        if(!pump)return;
        c=crews.find(s=>!s.car);
        if(!c){
          if(crews.length>=(local?4:3))return;
          crews.push(c=createCrew(parent,walkers));
        }
        c.at=at;c.car=car;c.pump=pump;c.previous=time;
      }
      c.used=true;c.draw(car,kind,age/stage[kind],time,isElectric(ride.model),c);
      c.previous=time;
    },
    finish(){for(const c of crews)if(!c.used&&c.car){c.hide();c.car=null;}}
  };
}
