import * as T from "three";
import {nearbySignals,signalColor,walkPosts} from "./daegu-signals.js";
import {crossingRoutes,walkGreen} from "./daegu-crosswalks.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {parts} from "./travel-parts.js";
import {profile} from "./model-profiles.js";

const height=5.43,pitch=.535,steel=0x9aa7aa,iron=0x43515b;
const colors={red:0xff2617,amber:0xffbd16,green:0x12ff96};

function mast(){
  const p=parts(T),box=new T.BoxGeometry(),ring=new T.CylinderGeometry(1,1,1,10);
  const band=(y,r,h,tint)=>p.add(ring,tint,0,y,0,r,h,r);
  p.add(profile(T,[[-.16,.24],[.08,.24],[.105,.19],[.25,.168],[.285,.124],
    [1.36,.114],[1.4,.104],[6.69,.078],[6.735,.065]],{sides:10}),steel);
  band(.17,.195,.15,iron);
  band(.64,.13,.78,0x273039);
  for(const y of [.41,.65,.89])band(y,.134,.10,0xffbc1b);
  for(const y of [1.06,1.36,5.86,6.57])band(y,.125,.065,iron);
  // Service cover and reflective strip on the traffic side.
  p.add(box,iron,0,1.76,.089,.15,.41,.078);
  p.add(box,0xcad0ce,0,1.77,.136,.125,.34,.024);
  p.add(box,0xffcc35,0,1.86,.15,.105,.072,.009);
  band(6.74,.099,.044,iron);
  return p.finish();
}

function arm(){
  const p=parts(T);
  // The whole span scales in X, with fixed cross-section and mount height.
  p.add(new T.CylinderGeometry(.057,.083,1,8),steel,-.5,5.86,0,1,1,1,0,0,Math.PI/2);
  p.tube(iron,.014,[[0,6.58,0],[-.38,6.19,0],[-.87,5.91,0]],8,5);
  return p.finish();
}

function housing(){
  const board=parts(T),box=new T.BoxGeometry();
  // Rounded bezel, reflective edge, recessed lenses, and individual sun hoods.
  board.add(profile(T,[[-.146,.776,.237],[-.105,.835,.304],[.063,.835,.304],
    [.085,.814,.288]],{axis:"z",power:.24}),0x1b2429);
  board.add(profile(T,[[.082,.809,.284],[.092,.805,.28]],{axis:"z",power:.24}),0x879396);
  board.add(profile(T,[[.091,.792,.265],[.102,.791,.264]],{axis:"z",power:.24}),0x12191e);
  for(const side of [-1,1]){
    board.add(box,iron,.49*side,.37,0,.071,.18,.088);
    board.add(box,iron,.49*side,.43,0,.098,.17,.16);
  }
  const visor=new T.CylinderGeometry(.214,.225,.175,12,1,true,1.31,3.663);
  const rim=new T.CylinderGeometry(.206,.231,.04,20);
  const lens=new T.CircleGeometry(.182,24);
  for(const i of [-1,0,1]){
    const x=i*pitch;
    board.add(rim,0x35414a,x,0,.118,1,1,1,Math.PI/2);
    board.add(lens,0x101a20,x,0,.14);
    board.add(visor,0x111a21,x,0,.19,1,1,1,Math.PI/2);
  }
  return board.finish();
}

// One shared RGBA sprite. Keep the core opaque, with a fine LED matrix up
// close and a soft falloff outside the lens. Mipmaps smooth distant LEDs.
function lensMap(){
  const n=192,pixels=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(y*n+x),r=Math.hypot(x+.5-n/2,y+.5-n/2)/29;
    const value=r<1&&(x%4===0||y%4===0)?192:255;
    pixels[i]=pixels[i+1]=pixels[i+2]=value;
    pixels[i+3]=r<1?255:Math.round(145*Math.exp(-2.4*(r-1)));
  }
  const tex=new T.DataTexture(pixels,n,n);
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

function makeBatches(parent){
  const lit=new T.MeshLambertMaterial({vertexColors:true});
  const dark=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const led=new T.MeshBasicMaterial({map:lensMap(),transparent:true,depthWrite:false,toneMapped:false});
  const geometry=[mast(),arm(),housing(),new T.PlaneGeometry(1.2,1.2)];
  const materials=[lit,lit,dark,led],meshes=[];
  let size=0;
  return {meshes,led,reserve(count){
    if(count>size){
      size=Math.max(8,2**Math.ceil(Math.log2(count)));
      for(const mesh of meshes){mesh.removeFromParent();mesh.dispose();}
      meshes.length=0;
      for(let i=0;i<geometry.length;i++){
        const mesh=new T.InstancedMesh(geometry[i],materials[i],size);
        mesh.name="대구 교차로 신호등";
        mesh.frustumCulled=false;
        mesh.receiveShadow=i<3;
        parent.add(mesh);meshes.push(mesh);
      }
    }
    for(const mesh of meshes){mesh.count=count;mesh.visible=count>0;}
  }};
}

// All nearby pedestrian signals share one post batch and two LED batches.
function pedestrianLights(parent){
 const box=new T.BoxGeometry(),hanging=[];
 function caseGeometry(suspended){
   const post=parts(T);
   if(suspended)post.add(new T.CylinderGeometry(.045,.045,.38,8),iron,0,2.93,0);
   else post.add(new T.CylinderGeometry(.045,.067,2.68,8),iron,0,1.34,0);
   post.add(box,0x303b42,0,2.41,.045,.43,.83,.21);
   post.add(box,0x0a1219,0,2.41,.16,.385,.78,.04);
   for(const y of [2.41,2.81])post.add(box,iron,0,y,.22,.43,.024,.19);
   return post.finish();
 }
 function figure(walk){
   const g=parts(T),y=walk?2.21:2.61,c=walk?0x36ff9c:0xff3937;
   g.add(new T.CircleGeometry(.038,12),c,walk?.026:0,y+.109,.189);
   g.add(box,c,0,y+.012,.19,.068,.127,.012,0,0,walk?-.23:0);
   for(const sign of [-1,1]){
     g.add(box,c,sign*(walk?.055:.022),y-.092,.19,.033,.13,.013,0,0,walk?sign*.59:0);
     g.add(box,c,sign*(walk?.068:.055),y+.006,.19,.024,.116,.011,0,0,walk?sign*.88:0);
   }
   return g.finish();
 }
 const shapes=[caseGeometry(false),figure(false),figure(true)],lit=new T.MeshLambertMaterial({vertexColors:true}),
   leds=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),batches=[],sites=[];
 const m=new T.Matrix4(),off=new T.Matrix4().makeScale(0,0,0);
 let capacity=0,hangingShape;
 function rebuild(heads){
   let used=0;
   sites.length=0;
   for(const h of heads){
     if(!crossingRoutes(h).length)continue;
     for(const {x,z,side,suspended} of walkPosts(h)){
       m.makeRotationY(Math.atan2(side*h.uz,-side*h.ux));
       m.setPosition(x,suspended?surfaceAt(h.x,h.z)+5.86-3.10:surfaceAt(x,z),z);
       if(suspended){
         if(used===hanging.length){
           const sign=new T.Mesh(hangingShape??=caseGeometry(true),lit);
           sign.name="횡단보도 현수식 보행 신호";
           sign.matrixAutoUpdate=false;
           parent.add(sign);hanging.push(sign);
         }
         const sign=hanging[used++];
         sign.visible=true;sign.matrix.copy(m);sign.matrixWorldNeedsUpdate=true;
       }
       sites.push({h,matrix:m.clone(),suspended});
     }
   }
   for(let i=used;i<hanging.length;i++)hanging[i].visible=false;
   if(sites.length>capacity){
     for(const mesh of batches){mesh.removeFromParent();mesh.dispose();}
     capacity=2**Math.ceil(Math.log2(sites.length));batches.length=0;
     for(const shape of shapes){
       const mesh=new T.InstancedMesh(shape,batches.length?leds:lit,capacity);
       mesh.name="횡단보도 보행 신호";mesh.frustumCulled=false;
       parent.add(mesh);batches.push(mesh);
     }
   }
   for(const mesh of batches){mesh.count=sites.length;mesh.visible=sites.length>0;}
   if(!sites.length)return;
   sites.forEach((s,i)=>batches[0].setMatrixAt(i,s.suspended?off:s.matrix));
   batches[0].instanceMatrix.needsUpdate=true;
 }
 function update(time){
   let changed=false;
   for(let i=0;i<sites.length;i++){
     const s=sites[i],green=walkGreen(s.h,time);
     if(s.green===green)continue;
     s.green=green;changed=true;
     batches[1].setMatrixAt(i,green?off:s.matrix);
     batches[2].setMatrixAt(i,green?s.matrix:off);
   }
   if(changed)batches[1].instanceMatrix.needsUpdate=batches[2].instanceMatrix.needsUpdate=true;
 }
 return {rebuild,update};
}
export function drawSignals(parent){
  let walkers,batch,x=Infinity,z=Infinity,lastRadius;
  const heads=[],levels=[],phases=[],m=new T.Matrix4(),tint=new T.Color();
  // Local +Z faces incoming drivers and local +X points towards the kerb.
  function matrix(h,y,reach=0,front=0,length=1,skew=0){
    const {ux,uz}=h;
    if(reach)front+=h.along;
    return m.set(-uz*length+ux*skew,0,-ux,h.x+uz*reach-ux*front,
      0,1,0,y,ux*length+uz*skew,0,-uz,h.z-ux*reach-uz*front,0,0,0,1);
  }
  return (time,camera,night=0,quality)=>{
    const eye=camera.position,radius=quality==="low"?128:quality==="medium"?174:222;
    if(radius!==lastRadius||(eye.x-x)**2+(eye.z-z)**2>16**2){
      x=eye.x;z=eye.z;lastRadius=radius;
      nearbySignals(x,z,radius,heads);
      if(!heads.length&&!batch)return;
      batch??=makeBatches(parent);
      batch.reserve(heads.length);
      walkers??=pedestrianLights(parent);
      walkers.rebuild(heads);
      phases.length=0;
      const [poles,arms,boards]=batch.meshes;
      for(let i=0;i<heads.length;i++){
        const h=heads[i],y=levels[i]=surfaceAt(h.x,h.z);
        poles.setMatrixAt(i,matrix(h,y));
        arms.setMatrixAt(i,matrix(h,y,0,0,h.offset+.78,h.along));
        boards.setMatrixAt(i,matrix(h,y+height,h.offset));
      }
      poles.instanceMatrix.needsUpdate=arms.instanceMatrix.needsUpdate=boards.instanceMatrix.needsUpdate=true;
    }
    if(!heads.length)return;
    walkers.update(time);
    const bulbs=batch.meshes[3];
    batch.led.color.setScalar(1+.35*night);
    let dirty=false;
    for(let i=0;i<heads.length;i++){
      const h=heads[i],phase=signalColor(h,time);
      if(phase===phases[i])continue;
      dirty=true;phases[i]=phase;
      const reach=h.offset+(phase==="red"?pitch:phase==="green"?-pitch:0);
      bulbs.setMatrixAt(i,matrix(h,levels[i]+height,reach,.152));
      bulbs.setColorAt(i,tint.setHex(colors[phase]));
    }
    if(dirty)bulbs.instanceMatrix.needsUpdate=bulbs.instanceColor.needsUpdate=true;
  };
}
