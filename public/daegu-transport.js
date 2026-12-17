import * as T from "three";
import {grade,lakeSurface} from "./daegu-grade.js";
import {railPoint,railLength,hubs,stops,launch,marks} from "./daegu-travel.js";
import {localDaegu} from "./region-coordinates.js";
import {railStops} from "./daegu-sites.js";
import {drawSymbol} from "./sign-symbols.js";
import {transitText} from "./transport-signs.js";
import {buildCityTransit} from "./daegu-transit-scene.js";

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
function stopSign(p,symbol,color){
  const canvas=document.createElement("canvas");canvas.width=512;canvas.height=128;
  const c=canvas.getContext("2d");c.fillStyle="#153552";c.beginPath();c.roundRect(5,6,502,116,8);c.fill();
  c.fillStyle=color;c.fillRect(11,12,490,13);
  drawSymbol(c,symbol,66,70,65,"#f7fffe");
  transitText(c,p.name,298,69,374,62,"#ffffff",.026);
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
    const cable=kind==="cable",w=cable?2.65:3,d=cable?3.1:9;
    const c=kind==="green"?0x0b9762:kind==="red"||cable?0xdb463c:yellow;
    const metro=kind==="red"||kind==="green";
    if(metro){
      // Open glass walls at the sliding doors. A full translucent cube also
      // draws a horizontal pane across the aisle at waist height.
      for(const s of [-1,1]){
        const pane=new T.Mesh(cube,glass);
        pane.scale.set(.012,1.31,s>0?3.61:8.82);
        pane.position.set(s*1.45,1.403,s>0?2.61:0);root.add(pane);
        if(s>0){const back=pane.clone();back.position.z=-2.61;root.add(back);}
      }
    }else{
      const panes=new T.Mesh(cube,glass);
      panes.scale.set(w-.115,1.61,d-.12);panes.position.y=1.565;root.add(panes);
    }
    if(metro){
      root.userData.doors=[];
      for(const sign of [-1,1]){
        const door=new T.Group();root.add(door);root.userData.doors.push({door,sign});
        const parts=builder(door);
        parts.box(0,.398,0,.085,.795,.798,c);
        parts.box(0,1.891,0,.085,.257,.798,ivory);
        for(const side of [-1,1])parts.box(0,1.039,side*.384,.082,1.973,.036,navy);
        parts.finish();door.position.set(1.51,0,sign*.4);
      }
    }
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
      if(!metro||s<0){
        box(x,.62,0,.099,.137,d+.023,ivory);
        box(x,.103,0,.107,.061,d+.031,navy);
      }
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
      const spans=metro&&s>0?[-1,1]:[0];
      for(const part of spans){
        const length=part?d/2-.8:d;
        box(s*(w/2-.04),.38,part*2.65,.08,.76,length,c);
        box(s*(w/2-.04),.76,part*2.65,.095,.063,length,navy);
      }
      box(0,.32,s*(d/2-.05),w,.65,.1,c);
      for(let i=0;i<=(cable?1:4);i++){
        if(metro&&s>0&&i===2)continue;
        const z=(i/(cable?1:4)-.5)*(d-.13);
        box(s*(w/2-.07),1.6,z,.092,1.85,.095,navy);
      }
      box(s*(w/2-.08),2.44,0,.15,.15,d,c);
      box(0,2.44,s*(d/2-.09),w,.15,.17,c);
      if(!cable){
        for(const part of spans){
          const length=part?d/2-1.31:d-.75;
          box(s*1.12,.36,part*2.50,.52,.67,length,teal);
          box(s*1.36,.76,part*2.50,.14,.75,length,teal);
        }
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

// The travel curve is the player track. Offset the opposing track using
// its averaged tangent at the join so a tight turn cannot open a gap.
const gauge=4.38,returnStart=marks[0]-210,returnEnd=marks.at(-1)+210;
function parallel(d){
  const a=railPoint(d-7),p=railPoint(d),b=railPoint(d+7);
  const yaw=Math.atan2(b.x-a.x,b.z-a.z);
  return {x:p.x-gauge*Math.cos(yaw),z:p.z+gauge*Math.sin(yaw),h:p.h,yaw};
}
// One instance batch per paint finish for the three articulated cars.
function otherTrain(){
  const cars=[];
  for(const end of [-1,0,1]){
    const root=new T.Group(),{box,finish}=builder(root);
    const silver=0xc6d0d1,dark=0x203141;
    box(0,-.30,0,1.14,.79,11.88,dark);
    box(0,.52,0,2.92,1.32,12.78,silver);
    box(0,1.82,0,2.97,1.52,12.84,dark);
    box(0,2.66,0,2.99,.35,12.93,yellow);
    box(0,2.926,0,2.66,.214,12.73,silver);
    box(0,3.124,0,1.9,.205,7.71,navy);
    for(const s of [-1,1]){
      box(s*1.493,.779,0,.074,.49,12.89,yellow);
      box(s*1.485,.206,0,.07,.14,12.87,dark);
      for(let j=-3;j<=3;j++){
        const z=j*1.78;
        if(Math.abs(j)===2){
          box(s*1.497,1.37,z,.059,2.49,1.587,silver);
          box(s*1.53,1.776,z,.033,1.129,1.44,dark);
          box(s*1.538,.74,z,.041,.462,1.58,yellow);
          box(s*1.55,1.361,z,.037,2.449,.036,dark);
        }else{
          box(s*1.496,1.799,z,.031,1.03,1.642,0x416071);
          box(s*1.521,2.237,z,.026,.052,1.617,0x8eb7c7);
        }
      }
      if(end!==s){
        box(0,1.35,s*6.58,2.63,2.64,.296,navy);
        continue;
      }
      box(0,1.81,s*6.43,2.803,1.62,.25,dark,0,-s*.229);
      box(0,1.648,s*6.56,2.536,.953,.044,0x3e5763,0,-s*.229);
      box(0,.693,s*6.401,2.84,.736,.466,yellow);
      box(0,.178,s*6.405,2.55,.296,.29,dark);
      for(const x of [-1,1]){
        box(x*1.352,1.824,s*6.455,.147,1.64,.165,yellow,0,-s*.229);
        box(x*.912,.679,s*6.649,.575,.169,.046,s<0?ivory:0xe34332);
      }
    }
    finish();cars.push(root);
  }
  return cars;
}
export function drawTransit(parent,kit,walkerModels,nearBuses=[]){
  const group=new T.Group(),fixed=builder(group),signs=[];
  parent.add(group);
  for(const id of stops){
    // The rail concourses have anchored entrance signs in railDetails.
    if(id==="station"||id==="daegu"||id==="jungang"||id==="banwoldang"||railStops.includes(id))continue;
    const p=hubs[id];
    const sign=stopSign(p,id==="suseong"?"ship":id==="apsan"?"trees":"bus","#227664");signs.push(sign);group.add(sign);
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
  for(let d=returnStart;d<returnEnd;d+=8){
    const a=parallel(d),b=parallel(Math.min(d+8,returnEnd));
    const length=Math.hypot(b.x-a.x,b.z-a.z),angle=Math.atan2(b.x-a.x,b.z-a.z);
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2,y=(a.h+b.h)*.5,pitch=-Math.atan2(b.h-a.h,length);
    const part=section(a);
    part.box(x,y-1.23,z,.96,1.1,length+.17,0xa5afb2,angle,pitch);
    part.box(x,y-.74,z,1.03,.13,length+.17,navy,angle,pitch);
  }
  for(let d=8;d<railLength;d+=26){
    if(marks.some(m=>Math.abs(d-m)<26))continue;
    const p=railPoint(d),pieces=section(p);
    const bottom=grade(p.x,p.z)-.38,top=p.h-1.78;
    const pair=d>returnStart&&d<returnEnd,q=pair?parallel(d):p,a=pair?q.yaw:-p.heading*Math.PI/180;
    const x=(p.x+q.x)/2,z=(p.z+q.z)/2;
    pieces.box(x,(top+bottom)/2,z,pair?1.34:.91,Math.max(.1,top-bottom),pair?1.49:.91,0xa5afb2,a);
    pieces.box(x,top-.24,z,pair?6.25:2.62,.58,1.7,0xa5afb2,a);
    if(pair){
      pieces.box(x,top-.77,z,3.69,.51,1.54,0xa5afb2,a);
      pieces.box(x,top-1.234,z,1.86,.41,1.52,0xa5afb2,a);
      pieces.box(x,bottom+.71,z,1.56,1.52,1.74,navy,a);
    }
  }
  for(const s of spans.values()){s.parts.finish();delete s.parts;}
  fixed.finish();
  const users=new Map(),display=carriage("boat");
  display.position.set(launch.x+3,lakeSurface+.265,launch.z);display.rotation.y=Math.PI;group.add(display);
  const train=otherTrain();group.add(...train);
  const cityTransit=buildCityTransit(group,kit,walkerModels,builder,carriage,nearBuses);
  return (state,camera)=>{
    group.visible=camera.position.z> -3600;
    for(const s of spans.values())s.root.visible=(s.x-camera.position.x)**2+(s.z-camera.position.z)**2<680**2;
    if(!group.visible)return;
    cityTransit(state,camera);
    for(const sign of signs)sign.visible=camera.position.distanceToSquared(sign.position)<80**2;
    // An opposing train runs between the playable stops. The lead and tail
    // follow their own curve samples, rather than swinging off the rail.
    const phase=state.clock/78%(returnEnd-returnStart),p=parallel(returnEnd-phase);
    const show=(camera.position.x-p.x)**2+(camera.position.z-p.z)**2<380**2;
    for(let i=0;i<3;i++){
      const car=train[i],d=returnEnd-phase+(i-1)*13.46;
      car.visible=show&&d>=returnStart+7&&d<=returnEnd-7;
      if(!car.visible)continue;
      const q=i===1?p:parallel(d);
      car.position.set(q.x,q.h,q.z);car.rotation.y=q.yaw;
      car.rotateX(-Math.atan2(railPoint(d+6).h-railPoint(d-6).h,12));
    }
    for(const car of users.values())car.visible=false;
    for(const person of [state.me,...state.peers]){
      const r=person.daeguRide;if(!r||r.kind==="tower"||r.kind==="metro"||r.kind==="bus")continue;
      const q=localDaegu(person);if((q.x-camera.position.x)**2+(q.z-camera.position.z)**2>240**2)continue;
      let car=users.get(person.id);
      if(!car||car.name!==r.kind){
        if(car){car.traverse(m=>m.isInstancedMesh&&m.dispose());car.removeFromParent();}
        car=carriage(r.kind);car.name=r.kind;users.set(person.id,car);group.add(car);
      }
      car.visible=true;car.position.set(q.x,r.h,q.z);car.rotation.y=-person.heading*Math.PI/180;
      if(r.kind==="boat")car.rotation.z=.026*Math.sin(state.clock/350);
    }
    for(const [id,car] of users)if(!car.visible){
      car.traverse(m=>m.isInstancedMesh&&m.dispose());car.removeFromParent();users.delete(id);
    }
  };
}
