import * as T from "three";
import {grade,lakeSurface} from "./daegu-grade.js";
import {moorings} from "./daegu-water.js";
import {railPoint,railLength,railTrack,railMotion,railDuration,hubs,stops,launch,marks} from "./daegu-travel.js";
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
      ball(s*.762,.12,.22,.625,.107,2.05,teal);
      ball(s*.73,.39,.86,.48,.29,.71,ivory,0,-.28);
      box(s*.58,.355,-.1,.067,.06,.64,teal);
      box(s*.58,.4,-.39,.054,.218,.06,navy,0,.31);
      box(s*.58,.5,-.355,.24,.06,.06,navy);
      box(s*.26,.169,-.71,.34,.066,.246,navy,0,-.32);
      box(s*.51,.2,1.013,.363,.305,.076,yellow);
    }
    ball(0,.186,-1.056,1.48,.437,.74,ivory);
    ball(0,.535,-1.258,.503,.94,.625,ivory,0,-.286);
    ball(0,1.023,-1.426,.699,.743,.745,ivory);
    ball(0,.954,-1.828,.525,.165,.44,0xe76835);
    ball(0,.895,-1.826,.465,.114,.398,yellow);
    for(const s of [-1,1]){
      ball(s*.244,1.092,-1.654,.123,.145,.123,navy);
      ball(s*.244,1.126,-1.705,.045,.042,.037,ivory);
      ball(s*.334,.977,-1.492,.057,.093,.145,0xe76835);
    }
    box(0,-.05,0,1.36,.22,2.12,teal);box(0,.36,.02,1.28,.17,.57,ivory);box(0,.63,.31,1.36,.62,.15,teal);
    for(const x of [-.58,.58]){
      box(x,1.12,.49,.044,1.94,.044,navy);
      box(x,1.798,.206,.043,.754,.043,navy,0,.798);
    }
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
const returnStart=0,returnEnd=railLength;
function parallel(d){
  const p=railTrack(d,-1);
  return {...p,yaw:-p.heading*Math.PI/180};
}
// The observation window stays clear at seated and standing eye level.
// Each sliding leaf moves in the local frame, on the platform side only.
function observationCar(){
  const root=new T.Group(),{box,ball,finish}=builder(root);
  const alloy=0xd8dfdd,trim=0x384658,cloth=0x227b91;
  function pane(x,y,z,w,h,d){
    const g=new T.Mesh(cube,glass);g.position.set(x,y,z);g.scale.set(w,h,d);root.add(g);
  }
  box(0,-.27,0,1.23,.83,11.91,navy);
  box(0,-.14,0,2.93,.27,12.87,alloy);
  box(0,.01,0,1.97,.018,12.78,0xadb7b8);
  box(0,2.74,0,2.98,.22,12.96,alloy);
  box(0,2.94,0,1.89,.18,7.56,trim);
  for(const s of [-1,1]){
    const x=s*1.45;
    box(x,2.48,0,.11,.34,12.94,yellow);
    box(s*.81,2.583,0,.16,.075,11.74,0xfff5da);
    box(s*.7,2.212,0,.044,.045,9.59,alloy);
    for(let j=-5;j<=5;j++){
      const z=j*.836;
      box(s*.7,2.09,z,.019,.254,.026,trim);
      box(s*.7,1.94,z,.026,.038,.214,yellow);
      for(const side of [-1,1])box(s*.7,1.99,z+side*.09,.023,.101,.021,yellow);
    }
    for(const j of [-1,1]){
      const length=s===1?6.41:5.46,z=j*(6.41-length*.5);
      pane(x,1.53,z,.014,1.63,length);
      box(x,.36,z,.111,.73,length,alloy);
      box(x,.49,z,.13,.38,length,yellow);
      box(x,2.29,z,.12,.14,length,navy);
      for(const d of [.99,2.58,4.21,5.63,6.38])box(x,1.51,d*j,.12,1.65,.108,trim);
      box(s*1.16,.24,j*3.37,.47,.39,4.19,alloy);
      box(s*1.34,.729,j*3.37,.129,.49,4.19,cloth);
      for(let i=0;i<8;i++)box(s*1.15,.45,j*(1.55+i*.52),.49,.093,.506,cloth);
      box(s*.925,1.26,j*1.24,.053,2.55,.053,alloy);
    }
    box(s*1.37,1.53,-6.415,.133,1.91,.126,navy);
    ball(s*.94,.523,-6.562,.59,.138,.067,ivory);
  }
  box(1.45,1.55,0,.092,1.62,.067,trim);
  box(0,.404,-6.395,2.88,.83,.318,yellow);
  box(0,.849,-6.19,2.71,.092,.517,navy);
  box(0,2.415,-6.407,2.88,.436,.198,navy);
  box(0,2.476,-6.528,2.53,.106,.044,yellow);
  pane(0,1.532,-6.399,2.75,1.49,.014);
  box(0,1.264,6.388,2.89,2.53,.123,alloy);
  box(0,1.19,6.305,1.53,2.38,.1,trim);
  box(0,1.39,6.248,1.31,1.45,.023,0x577684);
  root.userData.doors=[];
  for(const s of [-1,1]){
    const door=new T.Group(),part=builder(door);
    part.box(0,.398,0,.084,.79,.951,alloy);
    part.box(0,.478,0,.097,.36,.952,yellow);
    part.box(0,2.196,0,.079,.254,.951,alloy);
    for(const j of [-1,1])part.box(0,1.422,j*.444,.076,1.36,.049,trim);
    const window=new T.Mesh(cube,glass);
    window.scale.set(.012,1.33,.866);window.position.y=1.433;door.add(window);
    part.finish();root.add(door);root.userData.doors.push({door,s});
  }
  finish();return root;
}
function trainSet(rider){
  const root=new T.Group(),cars=otherTrain(rider);
  root.name="rail";root.add(...cars);return root;
}
function placeTrain(root,phase){
  const {sign,d,doors}=phase;
  for(let i=0;i<3;i++){
    const car=root.children[i],p=railTrack(d+sign*(1-i)*13.46,sign);
    car.position.set(p.x,p.h,p.z);car.rotation.set(p.pitch,-p.heading*Math.PI/180,0,"YXZ");
    if(!i&&car.userData.doors)for(const {door,s} of car.userData.doors)
      door.position.set(-1.48,0,s*(.478+doors*.93));
  }
}
// One instance batch per paint finish for the three articulated cars.
function otherTrain(rider){
  const cars=[];
  for(const end of [-1,0,1]){
    if(rider&&end===-1){cars.push(observationCar());continue;}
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
  const users=new Map(),display=new T.Group();
  // One set of instanced draws for the entire moored fleet. Children
  // oscillate as a single floating pontoon, independent of the player.
  display.position.set(launch.x,lakeSurface+.265,launch.z);
  const sample=carriage("boat"),matrix=new T.Matrix4(),base=new T.Matrix4();
  for(const part of sample.children){
    const batch=new T.InstancedMesh(part.geometry,part.material,part.count*moorings.length);
    let index=0;
    for(const b of moorings){
      base.makeRotationY(Math.PI).setPosition(b.x-launch.x,0,b.z-launch.z);
      for(let i=0;i<part.count;i++){
        part.getMatrixAt(i,matrix);batch.setMatrixAt(index++,matrix.premultiply(base));
      }
    }
    batch.receiveShadow=true;display.add(batch);part.dispose();
  }
  group.add(display);
  // Allocate only the sets visible from the current neighbourhood.
  const passing=[];
  const cityTransit=buildCityTransit(group,kit,walkerModels,builder,carriage,nearBuses);
  return (state,camera)=>{
    group.visible=camera.position.z> -3600;
    for(const s of spans.values())s.root.visible=(s.x-camera.position.x)**2+(s.z-camera.position.z)**2<680**2;
    if(!group.visible)return;
    cityTransit(state,camera);
    display.visible=camera.position.distanceToSquared(display.position)<227**2;
    if(display.visible)display.position.y=lakeSurface+.265+.028*Math.sin(state.clock/534);
    for(const sign of signs)sign.visible=camera.position.distanceToSquared(sign.position)<80**2;
    let count=0;
    const passengers=[];
    for(const person of [state.me,...state.peers]){
      const r=person.daeguRide;
      if(r?.kind!=="rail")continue;
      const phase=railMotion(r.from,r.to,state.clock-r.start);
      if(phase)passengers.push(phase);
    }
    for(const sign of [1,-1]){
      const from=sign>0?railStops[0]:railStops.at(-1),to=sign>0?railStops.at(-1):railStops[0];
      const spacing=railDuration/9;
      const offset=(state.clock+(sign>0?0:spacing*.53))%spacing;
      for(let elapsed=offset;elapsed<railDuration;elapsed+=spacing){
        const phase=railMotion(from,to,elapsed),p=railPoint(phase.d);
        if((camera.position.x-p.x)**2+(camera.position.z-p.z)**2>465**2||
          passengers.some(q=>q.sign===sign&&Math.abs(q.d-phase.d)<88))continue;
        if(!passing[count]){passing[count]=trainSet(false);group.add(passing[count]);}
        const train=passing[count++];train.visible=true;placeTrain(train,phase);
      }
    }
    for(let i=count;i<passing.length;i++)passing[i].visible=false;
    for(const car of users.values())car.visible=false;
    for(const person of [state.me,...state.peers]){
      const r=person.daeguRide;if(!r||r.kind==="tower"||r.kind==="metro"||r.kind==="bus"||r.kind==="car")continue;
      const q=localDaegu(person);if((q.x-camera.position.x)**2+(q.z-camera.position.z)**2>240**2)continue;
      let car=users.get(person.id);
      if(!car||car.name!==r.kind){
        if(car){car.traverse(m=>m.isInstancedMesh&&m.dispose());car.removeFromParent();}
        car=r.kind==="rail"?trainSet(true):carriage(r.kind);car.name=r.kind;users.set(person.id,car);group.add(car);
      }
      if(r.kind==="rail"){
        const phase=railMotion(r.from,r.to,state.clock-r.start);if(!phase)continue;
        car.visible=true;placeTrain(car,phase);continue;
      }
      car.visible=true;car.position.set(q.x,r.h,q.z);car.rotation.y=-person.heading*Math.PI/180;
      if(r.kind==="boat")car.rotation.z=.026*Math.sin(state.clock/350);
    }
    for(const [id,car] of users)if(!car.visible){
      car.traverse(m=>m.isInstancedMesh&&m.dispose());car.removeFromParent();users.delete(id);
    }
  };
}
