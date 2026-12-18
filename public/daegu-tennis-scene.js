import * as T from "three";
import {parts} from "./travel-parts.js";
import {courtPoint,courtFacing,sampleShot,flight,tennisCourts} from "./daegu-tennis.js";

const pi=Math.PI,clamp=x=>Math.min(1,Math.max(0,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x));
const pale=0xfffbe7,ink=0x1b3240;
const slab=new T.BoxGeometry(),stick=new T.CylinderGeometry(.5,.5,1,10);
const matte=new T.MeshStandardMaterial({vertexColors:true,roughness:.59});
const armTarget=new T.Vector3(),handAngle=new T.Euler(),twist=new T.Quaternion();

// Share a single repeating open mesh and the crisp boundary lines across
// all ten courts. The painted map underneath still works at long range.
function courtSurfaces(parent){
  const canvas=document.createElement("canvas");canvas.width=canvas.height=32;
  const ctx=canvas.getContext("2d");ctx.fillStyle="#132e39";
  ctx.fillRect(0,0,3,32);ctx.fillRect(0,0,32,3);
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(158,11);
  const curtain=new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,transparent:true,depthWrite:false});
  const nets=new T.InstancedMesh(new T.PlaneGeometry(12.38,.9),curtain,tennisCourts.length);
  // The paint tile is deliberately sparse. Keep an unfiltered playing
  // surface between that texture and the narrow competition lines.
  const kit=parts(T);
  kit.add(slab,0x4781a8,0,-.012,0,10.98,.008,23.78);
  for(const s of [-1,1]){
    kit.add(slab,0x418a7f,s*7.535,-.012,0,4.09,.008,23.78);
    kit.add(slab,0x418a7f,0,-.012,s*15.045,19.16,.008,6.31);
    for(const x of [4.12,5.49])kit.add(slab,pale,s*x,0,0,.076,.006,23.78);
    kit.add(slab,pale,0,0,s*11.89,11.06,.006,.092);
    kit.add(slab,pale,0,0,s*6.4,8.28,.006,.08);
    kit.add(slab,pale,0,0,s*11.74,.07,.006,.23);
  }
  kit.add(slab,pale,0,0,0,.066,.006,12.77);
  const lines=new T.InstancedMesh(kit.finish(),matte,tennisCourts.length);
  const p=new T.Matrix4();
  for(const q of tennisCourts){
    p.makeRotationY(q.yaw).setPosition(q.x,q.h+.482,q.z);
    nets.setMatrixAt(q.court,p);
    lines.setMatrixAt(q.court,p.setPosition(q.x,q.h+.013,q.z));
  }
  const group=new T.Group();group.name="두류테니스장 네트";group.add(nets,lines);parent.add(group);
  return group;
}

function racket(tint){
  const kit=parts(T);
  kit.add(stick,ink,0,-.014,0,.049,.228,.049);
  for(let i=-4;i<5;i++)kit.add(stick,i===-4?tint:0x416076,0,i*.024-.013,0,.052,.008,.052);
  kit.add(stick,tint,0,.101,0,.049,.026,.049);
  kit.add(stick,ink,0,-.132,0,.059,.021,.059);
  for(const s of [-1,1]){
    kit.tube(tint,.014,[[0,.083,0],[s*.019,.131,0],[s*.047,.189,0],[s*.11,.265,0]]);
    kit.tube(ink,.011,[[s*.099,.264,0],[s*.059,.224,0],[0,.207,0]]);
    const edge=[];
    for(let i=0;i<=18;i++){
      const a=i/18*pi;edge.push([s*.157*Math.sin(a),.397-.195*Math.cos(a),0]);
    }
    kit.tube(tint,.015,edge,21,7);
    kit.tube(ink,.016,edge.slice(11,17),9);
  }
  for(let i=-7;i<=7;i++){
    const w=2*Math.sqrt(1-(i/8)**2);
    kit.add(slab,pale,i*.0196,.397,0,.003,w*.195,.003);
    kit.add(slab,pale,0,.397+i*.0244,0,w*.157,.003,.003);
  }
  return new T.Mesh(kit.finish(),matte);
}

function pose(model,tool,clock,r,bot,walkers){
  tool.visible=!!model?.arms;
  if(!tool.visible)return;
  const strike=bot?r.botSwing:r.swing;
  const age=strike?(clock-strike)*.001:1;
  const side=bot?r.botSide:r.swingSide,arm=side>0?0:1;
  const overhead=!bot&&r.shot?.serve;
  const wind=smooth((age+.33)/.23)*(1-smooth((age+.09)/.09));
  const follow=smooth(age/.15)*(1-smooth((age-.18)/.33));
  const hit=smooth((age+.085)/.085)*(1-smooth(age/.16));
  const ready=1-Math.min(1,wind+follow+hit);
  model.chest.rotation.y+=side*(-wind*.61+follow*.48);
  model.chest.rotation.x+=.067*ready+follow*.166-wind*.08;
  model.headJoint.rotation.y+=side*(wind*.34-follow*.21);
  armTarget.set(-side*(.377*ready+.547*wind+.436*hit-.062*follow),
    .134*ready+.18*wind+.246*hit+.481*follow,
    .267*ready-.175*wind+.372*hit+.392*follow);
  if(overhead){
    armTarget.y+=.33*wind+.566*hit;
    armTarget.x+=side*.164*hit;
    armTarget.z-=.103*hit;
  }
  walkers.gripTool(model,arm,armTarget);
  const toss=overhead&&age<0?smooth((age+.51)/.22)*(1-smooth((age+.23)/.22)):0;
  armTarget.set(side*(.231+.131*hit+.145*follow),.238+.459*toss-.085*follow,.327+.093*wind);
  walkers.gripTool(model,1-arm,armTarget);
  if(model.tray)model.tray.visible=false;
  if(model.parcel)model.parcel.visible=false;
  if(model.umbrella)model.umbrella.visible=false;
  model.chest.getWorldQuaternion(tool.quaternion);
  const roll=overhead?.34*wind+.14*hit-.84*follow+.96*ready:
    1.12*ready+1.28*wind+1.36*hit-.54*follow;
  handAngle.set(.34*ready+.54*follow+(overhead?.29*hit:0),side*(-.36*ready+wind-.7*hit),side*roll,"YXZ");
  tool.quaternion.multiply(twist.setFromEuler(handAngle));
  model.arms[arm].end.localToWorld(tool.position.set(0,-.042,.024));
  if(!bot&&model.label)model.label.visible=false;
}
function scoreboard(root){
  const cv=document.createElement("canvas");cv.width=384;cv.height=176;
  const g=cv.getContext("2d"),texture=new T.CanvasTexture(cv);
  texture.colorSpace=T.SRGBColorSpace;
  const kit=parts(T);
  kit.add(slab,ink,0,1.63,0,2.75,1.29,.14);
  for(const s of [-1,1]){
    kit.add(stick,ink,s*.95,.54,0,.073,1.08,.073);
    kit.add(slab,ink,s*.95,.048,0,.33,.096,.61);
  }
  const board=new T.Mesh(kit.finish(),matte);
  const face=new T.Mesh(new T.PlaneGeometry(2.65,1.21),new T.MeshBasicMaterial({map:texture}));
  face.position.set(0,1.63,.076);board.add(face);board.rotation.y=.42;board.position.set(-7.29,0,-1.26);root.add(board);
  let cache;
  return r=>{
    const score=r.mine*10+r.theirs;if(cache===score)return;
    cache=score;g.fillStyle="#102a36";g.fillRect(0,0,384,176);
    g.textAlign="center";g.fillStyle="#aeebda";g.font="bold 21px sans-serif";g.fillText("DURYU    /    COURT "+(r.court+1),192,28);
    for(const [x,label,count,c] of [[98,"나",r.mine,"#dbff67"],[286,"코치",r.theirs,"#ffffff"]]){
      g.fillStyle=c;g.font="bold 93px sans-serif";g.fillText(count,x,121);
      g.font="bold 24px sans-serif";g.fillText(label,x,156);
    }
    g.fillStyle="#3e6171";g.fillRect(191,48,2,110);
    texture.needsUpdate=true;
  };
}
const ballGeometry=new T.SphereGeometry(.084,20,12);
const ballMaterial=new T.MeshStandardMaterial({color:0xe3ff20,emissive:0xa7b800,emissiveIntensity:.72,roughness:.77});
function courtBall(root){
  const ball=new T.Mesh(ballGeometry,ballMaterial);
  const seam=[];
  for(let i=0;i<48;i++){
    const a=i*pi/24,b=.6*Math.sin(2*a);
    seam.push(new T.Vector3(Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b)).multiplyScalar(.084));
  }
  ball.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(seam,true),48,.004,5,true),
    new T.MeshBasicMaterial({color:0xfffffa})));
  const shadow=new T.Mesh(new T.CircleGeometry(.118,12),new T.MeshBasicMaterial({transparent:true,depthWrite:false,color:0x0e2333}));
  const guide=new T.Mesh(new T.RingGeometry(.39,.463,40),new T.MeshBasicMaterial({transparent:true,depthWrite:false,color:0xe2ff56}));
  shadow.rotation.x=guide.rotation.x=-pi/2;
  root.add(ball,shadow,guide);
  const tail=[];
  for(let i=0;i<5;i++){
    const ghost=new T.Mesh(ballGeometry,new T.MeshBasicMaterial({color:0xedff70,transparent:true,depthWrite:false,opacity:.39-i*.066}));
    ghost.scale.setScalar(.94-i*.146);root.add(ghost);tail.push(ghost);
  }
  return (s,clock,local,serving)=>{
    ball.visible=!!(s||serving);
    shadow.visible=!!s;
    for(const ghost of tail)ghost.visible=!!s&&clock>s.at;
    guide.visible=false;
    if(!s){
      if(serving){
        serving.localToWorld(ball.position.set(0,-.054,.122));
        root.worldToLocal(ball.position);
      }
      return;
    }
    const f=flight(s),p=sampleShot(s,clock,f);
    ball.position.set(p.x,p.y,p.z);ball.rotation.set(clock*.012,clock*.004,0);
    shadow.position.set(p.x,.023,p.z);shadow.material.opacity=.51/(1+p.y*.36);
    if(local&&s.vz>0&&p.bounce===0){
      guide.visible=true;guide.position.set(f.x,.024,f.z);
      guide.scale.setScalar(.65+.75*clamp((s.at+f.first*1000-clock)/1100));
      guide.material.opacity=.67+.22*Math.sin(clock*.013);
    }
    for(const [i,ghost] of tail.entries())if(ghost.visible){
      const q=sampleShot(s,clock-10*(i+1),f);
      ghost.position.set(q.x,q.y,q.z);
    }
  };
}

function createMatch(parent,walkers){
  const root=new T.Group(),user=racket(0x18d8b7),coach=racket(0xff663e);
  parent.add(root,user,coach);
  const score=scoreboard(root),drawBall=courtBall(root);
  const model=walkers.create(0xe45331,null,null,"duryu-coach");
  const bot={character:"woman",look:{outfit:"tee",hair:"bob",eyes:"soft"},
    coat:0xe45331,heading:0,stepping:false,running:false,wave:0};
  let last=null;
  function show(q,r,actor,clock,local){
    const dt=Math.max(.001,Math.min(.12,(clock-(last??clock))/1000));
    const p=courtPoint(q,r.side,r.botX,r.botZ);
    bot.vx=last?(p.x-bot.x)/dt:0;bot.vy=last?(p.y-bot.y)/dt:0;
    bot.x=p.x;bot.y=p.y;bot.heading=courtFacing(q,-r.side);
    bot.stepping=Math.hypot(bot.vx,bot.vy)>.2;bot.running=bot.stepping;
    last=clock;
    root.position.set(q.x,q.h,q.z);root.rotation.y=q.yaw+(r.side>0?0:pi);
    root.visible=true;
    walkers.update(model,bot,{now:clock,clock,delta:dt,floor:q.h});
    pose(model,coach,clock,r,true,walkers);
    pose(actor,user,clock,r,false,walkers);
    score(r);drawBall(r.shot,clock,local,!r.swing&&actor?.arms?.[1].end);
  }
  function hide(){
    last=null;root.visible=user.visible=coach.visible=model.group.visible=false;
  }
  return {show,hide};
}

export function createTennisScene(parent,walkerModels){
  const matches=[],seen=new Set();
  let facilities;
  return (state,camera,models)=>{
    const close=Math.abs(camera.position.x+2880)<186&&Math.abs(camera.position.z-2094)<181;
    if(close)facilities??=courtSurfaces(parent);
    if(facilities)facilities.visible=close;
    seen.clear();
    if(close)for(const actor of [state.me,...state.peers]){
      const r=actor.daeguRide;if(r?.kind!=="tennis"||seen.has(r.court))continue;
      const q=tennisCourts[r.court];
      if(!q||(camera.position.x-q.x)**2+(camera.position.z-q.z)**2>82**2)continue;
      const slot=matches[seen.size]??=createMatch(parent,walkerModels);
      slot.show(q,r,models.get(actor.id),state.clock,actor===state.me);
      seen.add(r.court);
    }
    for(let i=seen.size;i<matches.length;i++)matches[i].hide();
  };
}
