import {profile} from "./model-profiles.js";
import {parts} from "./travel-parts.js";
import * as T from "three";
import {makeFishingRod} from "./fishing-rod-model.js";

const tau=2*Math.PI;
const smooth=(from,to,t)=>T.MathUtils.smoothstep(t,from,to);
const mix=T.MathUtils.lerp;
let kit;

function buildAssets(){
  const fishSkin=new T.MeshStandardMaterial({vertexColors:true,roughness:.41,metalness:.12,side:T.DoubleSide});
  const body=parts(T);
  // The lateral line arcs over the gill cover. Separate the bright belly,
  // barred flank and darker back along the same curved surface.
  const scales=profile(T,[[-.406,.022,.033],[-.342,.033,.056],[-.273,.047,.083],
    [-.214,.061,.103],[-.16,.073,.127],[-.112,.082,.148],[-.086,.087,.153],[-.03,.094,.159],
    [.011,.097,.161],[.055,.101,.164],[.104,.104,.164],[.153,.107,.158],[.183,.106,.156],
    [.227,.102,.148],[.271,.099,.138],[.292,.098,.129],[.306,.091,.125],[.322,.094,.12],
    [.381,.08,.103],[.41,.067,.081],[.46,.046,.054],[.484,.034,.03],[.5,.021,.017]],
    {axis:"z",sides:18,key:"silver-bream",shape:(x,v,z)=>[x*(v>0?.96:1),v+.012*Math.cos(z*7),z],
      paint:(j,i,x,v,z)=>j===16&&v<.035?0x286270:j>20?0x8d7970:v<-.087?0x265565:
       v<-.015?j%3===0&&z<.24?0x37717c:0x5da9a0:v<.013?0xbde5c4:v<.063?0x9dc7be:0xf0ebcf});
  body.add(scales);
  const eye=new T.SphereGeometry(1,10,7);
  for(const side of [-1,1]){
    body.add(eye,0xe6c766,side*.073,.043,.38,.014,.026,.026);
    body.add(eye,0x142733,side*.083,.043,.38,.009,.019,.019);
    body.add(eye,0xe7f5fc,side*.092,.048,.389,.003,.005,.005);
  }
  // Fins are tapered sections with narrow roots, sharing the fish's shading.
  const fin=(rows,key)=>profile(T,rows,{axis:"z",sides:8,key,paint:j=>j%2?0x3c8892:0x346674});
  body.add(fin([[-.19,.003,.006,0,-.106],[-.08,.012,.037,0,-.17],[.02,.009,.05,0,-.186],
    [.06,.007,.041,0,-.194],[.118,.004,.045,0,-.193],[.2,.003,.012,0,-.146]],"bream-crest"));
  body.add(fin([[-.20,.004,.006,0,.104],[-.114,.009,.034,0,.151],[.023,.005,.009,0,.135]],"bream-anal"));
  for(const side of [-1,1]){
    body.add(fin([[-.128,.002,.002,.057,.071],[-.045,.007,.022,.039,.049],[.044,.014,.035,.013,.029],[.09,.007,.018,0,.004]],
      "bream-pectoral"),0xffffff,side*.087,-.021,.19,side,1,1);
  }
  const tail=profile(T,[[-.153,.002,.01,0,-.162],[-.132,.004,.019,0,-.141],[-.084,.005,.032,0,-.11],
    [-.018,.009,.055,0,-.083],[.032,.009,.051,0,-.084],[.092,.006,.032,0,-.118],
    [.149,.003,.019,0,-.164],[.171,.001,.003,0,-.19]],{sides:8,key:"bream-tail",shape:(x,z,y)=>[x,(z+.125)*1.86-.085,y],
    paint:j=>j%2?0x31646e:0x4c9797});
  const cork=profile(T,[[-.096,.014],[-.073,.043],[-.03,.07],[.025,.078],[.036,.077],[.066,.074],
    [.076,.071],[.104,.049],[.131,.022],[.217,.015],[.239,.023],[.26,.032],[.28,.029],[.297,.009]],
    {key:"fishing-cork",sides:14,paint:j=>j===3||j===6?0x1d433f:j===4||j===5||j>7&&j<11?0xff5939:0xfff5bd});
  return {ring:new T.RingGeometry(.88,1,48).rotateX(-Math.PI/2),fish:body.finish(),fishSkin,tail,cork,
    float:new T.MeshBasicMaterial({vertexColors:true})};
}

function mesh(parent,geometry,material,x,y,z,w=1,h=1,d=1){
  const node=new T.Mesh(geometry,material);
  node.position.set(x,y,z);node.scale.set(w,h,d);parent.add(node);return node;
}

function makeTackle(model){
  const a=kit??=buildAssets(),sea=new T.Group();
  const {rod,shaft,crank,knob}=makeFishingRod(T,true);
  sea.name="낚싯줄과 찌";
  model.chest.add(rod);model.group.add(sea);sea.matrixAutoUpdate=false;
  const linePos=new T.BufferAttribute(new Float32Array(21*3),3).setUsage(T.DynamicDrawUsage);
  const lineGeometry=new T.BufferGeometry();lineGeometry.setAttribute("position",linePos);
  const lineMaterial=new T.LineBasicMaterial({color:0xe0efe6,transparent:true,opacity:.91,depthWrite:false});
  const line=new T.Line(lineGeometry,lineMaterial);line.frustumCulled=false;line.renderOrder=3;sea.add(line);
  const bob=new T.Group();bob.name="바다찌";sea.add(bob);
  mesh(bob,a.cork,a.float,0,0,0);
  const rings=[0,1].map(()=>mesh(sea,a.ring,new T.MeshBasicMaterial({color:0xd8eee4,transparent:true,depthWrite:false}),0,0,0));
  for(const ring of rings)ring.renderOrder=3;
  const fish=new T.Group();fish.name="선착장 물고기";sea.add(fish);
  mesh(fish,a.fish,a.fishSkin,0,0,0);
  const tail=mesh(fish,a.tail,a.fishSkin,0,0,-.377);
  function dispose(){
    rod.removeFromParent();sea.removeFromParent();
    shaft.geometry.dispose();lineGeometry.dispose();lineMaterial.dispose();
    for(const ring of rings)ring.material.dispose();
  }
  return {rod,sea,shaft,crank,knob,bob,fish,tail,linePos,line,rings,dispose,
    tip:new T.Vector3(),float:new T.Vector3(),from:new T.Vector3(),lastBob:new T.Vector3(),
    fishPoint:new T.Vector3(),bobVelocity:new T.Vector3(),drift:new T.Vector3(),
    stance:{angle:.82,bend:.055,wind:0,hook:0,pull:0,slack:.022},
    lastPhase:null,lastClock:0,reelAngle:0};
}

// The rod follows the avatar's bones. The float and fish use coastal coordinates
// but stay in the same visibility/disposal tree as the walker.
export function createFishingModels(root,waterline,gripTool){
  const rigs=new WeakMap(),grip=new T.Vector3(),tipToSea=new T.Matrix4();
  const worldToSea=new T.Matrix4(),swing=new T.Vector3(),lineTarget=new T.Color();
  return function poseFishing(player,model,clock){
    const f=player.fishing;
    let rig=rigs.get(model);
    if(!f){
      if(rig){rig.rod.visible=rig.sea.visible=false;rig.lastPhase=null;}
      return;
    }
    if(!rig){
      rig=makeTackle(model);rigs.set(model,rig);
      function removed(){
        model.group.removeEventListener("removed",removed);rig.dispose();rigs.delete(model);
      }
      model.group.addEventListener("removed",removed);
    }
    const {rod,sea,crank,bob,fish,tip}=rig;
    // A late remote packet still starts the return from what that viewer actually saw.
    const finishingReturn=f.phase==="ready"&&rig.lastPhase==="retrieve"&&clock<rig.returnEnd;
    const phase=finishingReturn?"retrieve":f.phase;
    const age=Math.max(0,(clock-f.at)/1000),seconds=clock/1000%14400;
    const dt=T.MathUtils.clamp((clock-rig.lastClock)/1000,0,.15),changed=phase!==rig.lastPhase;
    const cast=phase==="cast",fight=phase==="fight",caught=phase==="caught",miss=phase==="miss";
    const retrieve=phase==="retrieve";
    if(retrieve&&changed){
      rig.returnStart=clock;rig.returnEnd=Math.max(clock+140,f.at+650);
      rig.returnStance={...rig.stance,roll:bob.rotation.z,crank:rig.reelAngle};
      rig.drift.copy(rig.bobVelocity).multiplyScalar(rig.lastPhase==="cast" ? .085 : 0).clampLength(0,.82);
    }
    const returning=retrieve?T.MathUtils.clamp((clock-rig.returnStart)/(rig.returnEnd-rig.returnStart),0,1):0;
    const easeBack=smooth(0,1,returning);
    const tugBack=Math.sin(Math.PI*easeBack);
    let pull=f.pull??0;
    const tension=f.tension??0;
    const twitchAge=(clock-(f.twitch??0))/1000;
    const tug=twitchAge>=0?Math.sin(Math.min(1,twitchAge/.40)*Math.PI)*Math.max(0,1-twitchAge/.4):0;
    let wind=phase==="windup"?smooth(0,1,Math.max(age,f.charge??0)):
      cast?(1-smooth(0,.27,age))*(.40+.60*(f.charge??1)):0;
    let hook=fight?Math.sin(Math.PI*smooth(0,.47,age)):0;
    let angle=.56+tug*.25;
    if(phase==="ready")angle=.82;
    if(phase==="windup"||cast)angle=.61+1.59*wind-(cast ? .49*(1-smooth(.28,.78,age)) : 0);
    if(fight)angle=.55+tension*.58+hook*.57+(f.reel ? .045*Math.sin(seconds*10) : 0);
    if(caught)angle=1.19;
    if(retrieve){
      const pose=rig.returnStance;
      angle=mix(pose.angle,.82,easeBack)+.39*tugBack;
      const settle=1-smooth(0,.73,returning);
      wind=pose.wind*settle;hook=pose.hook*settle+.28*tugBack;pull=pose.pull*settle;
      rig.reelAngle=(pose.crank+tau*1.65*easeBack)%tau;
    }
    rod.visible=sea.visible=true;
    model.chest.rotation.x+=.035-.13*wind+.072*hook;
    model.chest.rotation.y+=.23*wind+.09*pull;
    model.headJoint.rotation.x+=.025+.045*(1-wind);
    if(model.umbrella)model.umbrella.visible=false;
    if(model.tray)model.tray.visible=false;
    rod.position.set(-.085-.047*wind,.285+.200*wind+.069*hook,.232-.101*wind);
    rod.rotation.set(Math.PI/2-angle,-.12-.32*pull+.53*wind,0,"YXZ");
    let bend=.055+.16*tug+.11*wind;
    if(cast)bend=.62*Math.sin(Math.PI*smooth(0,.29,age))+.08;
    if(fight)bend=.18+.66*tension+(f.surge ? .075*Math.sin(seconds*13) : 0);
    if(retrieve)bend=mix(rig.returnStance.bend,.055,easeBack)+.31*tugBack;
    const rodEnd=rig.shaft.bend(bend);
    if(f.reel&&(phase==="wait"||fight))rig.reelAngle=(rig.reelAngle+dt*13)%tau;
    crank.rotation.x=rig.reelAngle;
    gripTool(model,0,rod.position);
    gripTool(model,1,model.chest.worldToLocal(rig.knob.getWorldPosition(grip)));

    root.updateWorldMatrix(true,false);model.group.updateWorldMatrix(true,false);
    sea.matrix.copy(model.group.matrixWorld).invert().multiply(root.matrixWorld);sea.matrixWorldNeedsUpdate=true;
    worldToSea.copy(root.matrixWorld).invert();
    rod.updateWorldMatrix(true,false);tipToSea.multiplyMatrices(worldToSea,rod.matrixWorld);
    tip.copy(rodEnd).applyMatrix4(tipToSea);
    if(changed){
      rig.from.copy(rig.lastPhase?rig.lastBob:tip);
      if(retrieve&&!rig.lastPhase)rig.from.set(f.x,waterline(f.x,f.z),f.z);
      if(phase==="wait"||phase==="bite"||fight)rig.fishPoint.set(f.fishX??f.x,0,f.fishZ??f.z);
    }
    const wet=phase==="wait"||phase==="bite"||fight;
    const afloat=rig.float;
    if(wet||cast){
      const targetY=waterline(f.x,f.z);
      if(cast){
        const travel=smooth(.13,.78,age);
        afloat.lerpVectors(rig.from,swing.set(f.x,targetY,f.z),travel);
        afloat.y+=(2.0+1.15*(f.charge??0))*4*travel*(1-travel);
      }else{
        if(changed||!rig.lastPhase)afloat.set(f.x,targetY,f.z);
        const response=1-Math.exp(-dt*24);
        afloat.x=mix(afloat.x,f.x,response);afloat.z=mix(afloat.z,f.z,response);
        let dip=.018*Math.sin(seconds*5)+.05*tug;
        if(phase==="bite")dip=.23+.11*Math.sin(seconds*13);
        if(fight)dip=.07+.07*Math.sin(seconds*10);
        afloat.y=waterline(afloat.x,afloat.z)-dip;
      }
    }else{
      swing.copy(tip);swing.y-=caught ? .41 : .39;
      swing.x+=.048*Math.sin(seconds*2);swing.z+=.028*Math.cos(seconds*2.2);
      if(retrieve){
        const arc=Math.min(1.08,rig.from.distanceTo(swing)*.09);
        afloat.lerpVectors(rig.from,swing,easeBack);
        // A float interrupted in mid-flight coasts briefly before the line draws tight.
        afloat.addScaledVector(rig.drift,4.5*returning*(1-returning)**2);
        afloat.y+=arc*tugBack;
      }else if(caught||miss){
        const t=smooth(0,caught ? .62 : .48,age);
        afloat.lerpVectors(rig.from,swing,t);afloat.y+=.26*Math.sin(t*Math.PI);
      }else afloat.copy(swing);
    }
    if(dt>.001&&rig.lastPhase)rig.bobVelocity.subVectors(afloat,rig.lastBob).multiplyScalar(1/dt);
    else rig.bobVelocity.set(0,0,0);
    rig.lastBob.copy(afloat);bob.position.copy(afloat);
    bob.rotation.z=wet ? .13*Math.sin(seconds*5)+tug*.27 : .11*Math.sin(seconds*2.2);
    if(retrieve)bob.rotation.z=mix(rig.returnStance.roll,bob.rotation.z,easeBack)+.22*tugBack;
    const distance=tip.distanceTo(afloat);
    let slack=cast ? .25 : .022;
    if(wet)slack=fight ? .025+.14*(1-tension) : .26+.06*Math.sin(seconds*1.7);
    if(retrieve)slack=mix(rig.returnStance.slack,.022,smooth(0,.5,returning));
    const sag=Math.min(distance*.095,slack);
    for(let i=0;i<rig.linePos.count;i++){
      const t=i/(rig.linePos.count-1);
      rig.linePos.setXYZ(i,mix(tip.x,afloat.x,t),mix(tip.y,afloat.y+.16,t)-4*sag*t*(1-t),mix(tip.z,afloat.z,t));
    }
    rig.linePos.needsUpdate=true;
    rig.line.material.color.setHex(0xd5eee6).lerp(lineTarget.setHex(0xffb46b),fight?smooth(.52,.94,tension):0);
    for(let i=0;i<rig.rings.length;i++){
      const ring=rig.rings[i];ring.visible=wet;
      if(!wet)continue;
      const splash=phase==="bite"||fight&&f.surge;
      const elapsed=phase==="wait"&&twitchAge>=0&&twitchAge<.7?twitchAge:age;
      const cycle=(elapsed*(splash?1.65:.87)+i*.5)%1;
      const radius=(splash ? .18 : .095)+(splash ? .74 : .43)*cycle;
      ring.position.set(afloat.x,waterline(afloat.x,afloat.z)+.028+i*.003,afloat.z);
      ring.scale.setScalar(radius);ring.material.opacity=(1-cycle)*(splash ? .7 : .46);
    }
    fish.visible=(caught||wet)&&Number.isFinite(f.fishX)&&Number.isFinite(f.fishZ);
    if(fish.visible){
      const size=T.MathUtils.clamp((f.size??42)/100,.22,1.2);
      fish.scale.setScalar(size);
      rig.tail.rotation.y=(fight ? .46 : .26)*Math.sin(seconds*(fight?18:8));
      if(caught){
        fish.rotation.order="YXZ";fish.rotation.y=seconds*.9;
        fish.rotation.x=-Math.PI/2+.15*Math.sin(seconds*13);
        fish.position.copy(afloat);fish.position.y-=size*.48;
      }else{
        const follow=1-Math.exp(-dt*16),p=rig.fishPoint;
        const vx=f.fishX-p.x,vz=f.fishZ-p.z;
        p.x+=vx*follow;p.z+=vz*follow;
        const surface=waterline(p.x,p.z),strike=phase==="bite"||fight&&f.surge;
        fish.position.set(p.x,surface-(strike ? .045 : .14+.10*Math.sin(seconds*2.1)),p.z);
        const yaw=Math.hypot(vx,vz)>.04?Math.atan2(vx,vz):
          Math.hypot(afloat.x-p.x,afloat.z-p.z)>.08?Math.atan2(afloat.x-p.x,afloat.z-p.z):Math.PI-(f.bearing??0)*Math.PI/180;
        fish.rotation.order="YXZ";
        const turn=yaw-fish.rotation.y;
        fish.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(changed?1:follow);
        fish.rotation.x=(strike ? .21 : .065)*Math.sin(seconds*(strike?11:4));
      }
    }
    Object.assign(rig.stance,{angle,bend,wind,hook,pull,slack});
    rig.lastPhase=phase;rig.lastClock=clock;
  };
}
