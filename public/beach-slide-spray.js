import {slideProgress,slideSpeed,slideSplashTime} from "./beach-slide-motion.js";

// Each occupied boat or flume lane owns a pair of spray fans and one splash at water level.
export function createSlideSpray(T,vehicles){
  const drop=new T.SphereGeometry(1,6,4),ring=new T.RingGeometry(.87,1,36);
  const foam=new T.MeshBasicMaterial({color:0xf2ffff,transparent:true,opacity:.86,depthWrite:false});
  const dummy=new T.Object3D();
  function particles(parent,count,name){
    const mesh=new T.InstancedMesh(drop,foam,count);
    mesh.name=name;mesh.visible=false;mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const tint=new T.Color();
    for(let i=0;i<count;i++)mesh.setColorAt(i,tint.setHex(i%3?0xe8ffff:0x88dbef));
    parent.add(mesh);return mesh;
  }
  for(const v of vehicles){
    v.wake=particles(v.mount,32,"slide-wake");
    v.burst=particles(v.root,52,"slide-impact");
    v.hit=slideSplashTime(v.id,v.seat);
    v.contact=v.path.getPoint(slideProgress(v.id,v.hit,v.seat));
    v.ripple=new T.Mesh(ring,new T.MeshBasicMaterial({color:0xe5ffff,transparent:true,depthWrite:false}));
    v.ripple.rotation.x=-Math.PI/2;v.ripple.name="slide-ripple";v.ripple.visible=false;
    v.ripple.position.set(v.contact.x,.49,v.contact.z);v.root.add(v.ripple);
  }
  function fan(v,t,speed){
    const mesh=v.wake;
    mesh.visible=speed>1.1;
    if(!mesh.visible)return;
    const power=1-Math.exp(-speed/8);
    for(let i=0;i<32;i++){
      const u=(t*(1.1+power*.9)+(i>>1)*.618+i*.039)%1;
      const side=i%2?1:-1,arc=4*u*(1-u),size=(.035+.034*(i%4))*Math.sin(Math.PI*u)*power;
      dummy.position.set(side*(v.width*.73+u*(.32+.71*power)),.09+arc*(.22+.97*power)*(.65+.08*(i%5)),
        -v.width*.72-.32+(i%3)*.20+u*(.65+1.25*power));
      dummy.rotation.set(.5-u,.1*side,side*(u-.45));
      dummy.scale.set(size*.8,size*(1.4+.8*power),size);
      dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  }
  function splash(v,age){
    v.burst.visible=age>=0&&age<1.48;
    if(v.burst.visible){
      let n=0;
      for(let i=0;i<52;i++){
        const u=(age-i%6*.045)/(.66+(i%7)*.105);
        if(u<=0||u>=1)continue;
        const angle=i*2.39996,r=v.width*(.28+u*(1.35+.18*(i%6)));
        const size=Math.sin(Math.PI*u)*(.062+.018*(i%5));
        dummy.position.set(v.contact.x+Math.cos(angle)*r,.49+4*u*(1-u)*(.65+.72*v.width+.15*(i%4)),
          v.contact.z+Math.sin(angle)*r+u*.95);
        dummy.rotation.set(.5*Math.sin(angle),0,(u-.55)*Math.cos(angle));
        dummy.scale.set(size,size*1.9,size);dummy.updateMatrix();
        v.burst.setMatrixAt(n++,dummy.matrix);
      }
      v.burst.count=n;v.burst.instanceMatrix.needsUpdate=true;
    }
    const u=age/1.8;
    v.ripple.visible=u>0&&u<1;
    if(v.ripple.visible){
      const r=v.width*(.42+1.75*u);
      v.ripple.scale.set(r,r*.81,1);v.ripple.material.opacity=.68*(1-u);
    }
  }
  return function update(seconds,sessions){
    for(const v of vehicles){
      const ride=sessions.find(r=>r.kind===v.id);
      const occupied=ride?.riders.some(p=>v.id==="beach-x"||p.seat===v.seat);
      if(!occupied){v.wake.visible=v.burst.visible=v.ripple.visible=false;continue;}
      const t=seconds(v.id);
      fan(v,t,slideSpeed(v.id,t,v.seat));splash(v,t-v.hit);
    }
  };
}
