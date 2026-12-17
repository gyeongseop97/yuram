import * as T from "three";
import {grade,lakeSurface} from "./daegu-grade.js";
import {railPoint,railLength,hubs,stops,launch,marks} from "./daegu-travel.js";
import {localDaegu} from "./region-coordinates.js";

const yellow=0xf7b033,navy=0x243445,teal=0x0e9292,ivory=0xffffff;
const glass=new T.MeshStandardMaterial({color:0x96ddf4,transparent:true,opacity:.21,
  roughness:.21,metalness:.16,depthWrite:false,side:T.DoubleSide});
const cube=new T.BoxGeometry(),orb=new T.SphereGeometry(.5,16,10),materials=new Map();
function paint(color){
  if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.57,metalness:.12}));
  return materials.get(color);
}
function builder(parent){
  const sets=new Map(),o=new T.Object3D();
  function part(g,x,y,z,w,h,d,c,yaw=0,rx=0){
    const k=g.id*16777216+c;
    if(!sets.has(k))sets.set(k,{g,c,matrices:[]});
    o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(rx,yaw,0,"YXZ");o.updateMatrix();
    sets.get(k).matrices.push(o.matrix.clone());
  }
  return {box:(...args)=>part(cube,...args),ball:(...args)=>part(orb,...args),finish(){
    for(const {g,c,matrices} of sets.values()){
      const mesh=new T.InstancedMesh(g,paint(c),matrices.length);
      matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));
      mesh.receiveShadow=true;parent.add(mesh);
    }
  }};
}
function stopSign(p,caption,color){
  const canvas=document.createElement("canvas");canvas.width=512;canvas.height=128;
  const c=canvas.getContext("2d");c.fillStyle=color;c.beginPath();c.roundRect(5,6,502,116,27);c.fill();
  c.lineWidth=6;c.strokeStyle="#fffcde";c.stroke();c.fillStyle="#fff";c.font="bold 55px sans-serif";c.textAlign="center";c.fillText(caption,256,84,460);
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;
  const sign=new T.Sprite(new T.SpriteMaterial({map:t,transparent:true,depthWrite:false}));
  sign.position.set(p.x+3,grade(p.x+3,p.z-1.7)+2.89,p.z-1.7);sign.scale.set(3.4,.85,1);return sign;
}
function carriage(kind){
  const root=new T.Group(),{box,ball,finish}=builder(root);
  if(kind==="boat"){
    for(const s of [-1,1]){
      ball(s*.71,-.08,0,.63,.55,3.12,ivory);
      ball(s*.77,.08,-.02,.58,.46,2.66,yellow);
      box(s*.64,.25,.08,.1,.36,1.8,ivory);
      ball(s*.68,.82,-1.15,.056,.079,.075,navy);
      ball(s*.66,.53,-1.12,.34,.69,.45,yellow,0,-.26);
      ball(s*.66,.76,-1.24,.45,.48,.54,yellow);
      ball(s*.66,.74,-1.55,.33,.14,.29,0xe76835);
      for(const k of [-1,1])ball(s*.66+k*.185,.805,-1.35,.079,.085,.085,navy);
    }
    box(0,-.05,0,1.36,.22,2.12,teal);box(0,.36,.02,1.28,.17,.57,ivory);box(0,.63,.31,1.36,.62,.15,teal);
    for(const x of [-.58,.58])box(x,1.12,.49,.044,1.94,.044,navy);
    ball(0,2.12,.04,2.08,.24,1.9,teal);
    for(const s of [-1,0,1])box(s*.51,2.136,.04,.19,.18,s?1.49:1.81,ivory);
  }else{
    const cable=kind==="cable",w=cable?2.65:3,d=cable?3.1:9,c=cable?0xdb463c:yellow;
    const panes=new T.Mesh(cube,glass);
    panes.scale.set(w-.115,1.61,d-.12);panes.position.y=1.565;root.add(panes);
    // An opaque rim and skylight keep the overhead follow camera clear.
    box(0,-.18,0,w,.36,d,navy);
    for(const s of [-1,1]){
      box(s*(w/2-.144),2.516,0,.41,.087,d+.08,ivory);
      box(s*(w/2-.24),2.595,0,.23,.092,d-.17,c);
      box(0,2.516,s*(d/2-.15),w-.69,.087,.389,ivory);
      box(0,2.595,s*(d/2-.277),w-.49,.092,.225,c);
    }
    for(const s of [-1,1]){
      const x=s*(w/2-.026);
      box(x,.62,0,.099,.137,d+.023,ivory);
      box(x,.103,0,.107,.061,d+.031,navy);
      box(x,2.261,0,.108,.195,d,navy);
      box(x,2.069,0,.098,.041,d-.09,ivory);
      box(0,2.292,s*(d/2-.035),w-.04,.245,.098,navy);
      box(0,.70,s*(d/2-.028),w,.106,.075,ivory);
      box(0,1.53,s*(d/2-.036),.056,1.53,.064,navy);
      if(cable){
        box(x,1.09,0,.068,.066,d-.18,ivory);
        for(const j of [-1,1]){
          box(x,1.245,j*.532,.102,2.35,.056,navy);
          box(x+s*.066,.772,j*.094,.037,.37,.042,ivory);
        }
        box(s*1.11,.339,0,.31,.211,2.51,navy);
        box(s*1.11,.47,0,.36,.08,2.48,teal);
      }else{
        for(const j of [-1,1]){
          box(x,.39,j*2.21,.093,.73,1.12,navy);
          box(x,1.13,j*2.21,.118,2.31,.06,ivory);
          box(s*.92,.278,j*(d/2+.01),.49,.184,.062,j<0?ivory:0xc23c26);
        }
      }
    }
    for(const s of [-1,1]){
      box(s*(w/2-.04),.38,0,.08,.76,d,c);
      box(s*(w/2-.04),.76,0,.095,.063,d,navy);
      box(0,.32,s*(d/2-.05),w,.65,.1,c);
      for(let i=0;i<=(cable?1:4);i++){
        const z=(i/(cable?1:4)-.5)*(d-.13);
        box(s*(w/2-.07),1.6,z,.092,1.85,.095,navy);
      }
      box(s*(w/2-.08),2.44,0,.15,.15,d,c);
      box(0,2.44,s*(d/2-.09),w,.15,.17,c);
      if(!cable){
        box(s*1.12,.36,0,.52,.67,d-.75,teal);
        box(s*1.36,.76,0,.14,.75,d-.75,teal);
        box(s*1.02,.35,-d/2-.06,.42,.17,.08,ivory);
      }
    }
    if(cable){
      box(0,3.1,0,.12,1.32,.14,navy);box(0,3.73,0,.34,.14,.72,navy);
      for(const s of [-1,1]){
        box(0,2.71,s*.45,.132,.107,1.16,navy,0,s*.285);
        ball(0,3.75,s*.25,.41,.32,.32,navy);
      }
    }
    else box(0,-.5,0,1,.38,d-1,navy);
  }
  finish();return root;
}
export function drawTransit(parent){
  const group=new T.Group(),fixed=builder(group),signs=[];
  parent.add(group);
  for(const id of stops){
    const p=hubs[id],metro=["station","daegu","jungang","banwoldang","myeongdeok"].includes(id);
    const sign=stopSign(p,(metro?"M   ":"▣   ")+p.name,metro?"#1764a1":"#227664");signs.push(sign);group.add(sign);
    const h=grade(p.x+3,p.z-1.7);
    fixed.box(p.x+3,h+1.4,p.z-1.7,.115,2.8,.115,navy);
    fixed.box(p.x+3,h+.36,p.z-1.7,.4,.72,.4,teal);
    fixed.box(p.x+3,h+1.78,p.z-1.7,.56,.84,.1,ivory);
    for(let i=0;i<4;i++)fixed.box(p.x+3,h+1.99-i*.126,p.z-1.638,.42,.043,.04,i===0?teal:navy);
  }
  // Batch the long elevated track locally so distant spans can be culled.
  const spans=new Map();
  function section(p){
    const key=Math.floor(p.x/160)*256+Math.floor(p.z/160);
    if(!spans.has(key)){
      const root=new T.Group();group.add(root);
      spans.set(key,{x:p.x,z:p.z,root,parts:builder(root)});
    }
    return spans.get(key).parts;
  }
  for(let d=0;d<railLength;){
    const a=railPoint(d),end=Math.min(d+8,railLength),b=railPoint(end);
    const len=Math.hypot(b.x-a.x,b.z-a.z),angle=Math.atan2(b.x-a.x,b.z-a.z);
    const mid=(a.h+b.h)*.5,pitch=-Math.atan2(b.h-a.h,len);
    const pieces=section(a);
    pieces.box((a.x+b.x)/2,mid-1.23,(a.z+b.z)/2,.96,1.1,len+.17,0xa5afb2,angle,pitch);
    pieces.box((a.x+b.x)/2,mid-.74,(a.z+b.z)/2,1.03,.13,len+.17,navy,angle,pitch);
    d=end;
  }
  for(let d=8;d<railLength;d+=26){
    if(marks.some(m=>Math.abs(d-m)<7))continue;
    const p=railPoint(d),pieces=section(p);
    const bottom=grade(p.x,p.z)-.38,top=p.h-1.78;
    pieces.box(p.x,(top+bottom)/2,p.z,.91,Math.max(.1,top-bottom),.91,0xa5afb2);
    pieces.box(p.x,top-.13,p.z,2.62,.58,1.7,0xa5afb2,-p.heading*Math.PI/180);
  }
  for(const dist of marks){
    const p=railPoint(dist),a=Math.PI-p.heading*Math.PI/180,sectionAt=section(p);
    sectionAt.box(p.x,p.h-.55,p.z,8,.53,15,0xa5afb2,a);
    for(const s of [-1,1]){
      const x=p.x+s*2.75*Math.cos(a),z=p.z-s*2.75*Math.sin(a);
      sectionAt.box(x,p.h-.27,z,2.35,.46,15,ivory,a);
      sectionAt.box(x,p.h,z,.21,.04,14,yellow,a);
      sectionAt.box(x,p.h+2.9,z,3.2,.22,15,teal,a);
      for(const v of [-5,5])sectionAt.box(x+v*Math.sin(a),p.h+1.4,z+v*Math.cos(a),.15,3,.15,navy);
    }
  }
  for(const s of spans.values()){s.parts.finish();delete s.parts;}
  fixed.finish();
  const users=new Map(),display=carriage("boat");
  display.position.set(launch.x+3,lakeSurface+.265,launch.z);display.rotation.y=Math.PI;group.add(display);
  const train=carriage("rail");group.add(train);
  return (state,camera)=>{
    group.visible=camera.position.z> -3600;
    for(const s of spans.values())s.root.visible=(s.x-camera.position.x)**2+(s.z-camera.position.z)**2<680**2;
    if(!group.visible)return;
    for(const sign of signs)sign.visible=camera.position.distanceToSquared(sign.position)<80**2;
    const phase=state.clock/78%(railLength*2),p=railPoint(Math.min(phase,2*railLength-phase));
    train.position.set(p.x,p.h,p.z);train.rotation.y=-(p.heading+(phase>railLength?180:0))*Math.PI/180;
    train.visible=train.position.distanceToSquared(camera.position)<380**2;
    for(const car of users.values())car.visible=false;
    for(const person of [state.me,...state.peers]){
      const r=person.daeguRide;if(!r||r.kind==="tower")continue;
      const q=localDaegu(person);if((q.x-camera.position.x)**2+(q.z-camera.position.z)**2>240**2)continue;
      let car=users.get(person.id);
      if(!car||car.name!==r.kind){
        if(car){car.traverse(m=>m.isInstancedMesh&&m.dispose());car.removeFromParent();}
        car=carriage(r.kind);car.name=r.kind;users.set(person.id,car);group.add(car);
      }
      car.visible=true;car.position.set(q.x,r.h,q.z);car.rotation.y=-person.heading*Math.PI/180;
      if(r.kind==="boat")car.rotation.z=.026*Math.sin(state.clock/350);
      if(r.kind==="rail"&&train.position.distanceToSquared(car.position)<29**2)train.visible=false;
    }
    for(const [id,car] of users)if(!car.visible){
      car.traverse(m=>m.isInstancedMesh&&m.dispose());car.removeFromParent();users.delete(id);
    }
  };
}
