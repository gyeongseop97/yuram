import * as T from "three";
import {panState,tableAction} from "./home-meal.js";
import {buildHomeScene,buildHomePiece,setTableMeal} from "./home-scene.js";
import {pieces,canStand,defaultLayout,layoutIssue,homeAction,restPoint,inBed} from "./home-layout.js";

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const snap=n=>Math.round(n*10)/10;
const halfPi=Math.PI/2;
function release(group){
  const resources=new Set();
  group.traverse(node=>{
    if(node.geometry)resources.add(node.geometry);
    for(const m of [node.material].flat())if(m){
      resources.add(m);if(m.map)resources.add(m.map);
    }
  });
  group.removeFromParent();
  for(const r of resources)r.dispose();
}

export function createHomePlay({surface,city,home,viewport,own,id,walkers,notify,sendPose,sendLamp,changeSelection}){
  const {renderer,walkerModels,origin,emojiTexture,labelSprite,chatTexture}=viewport;
  const scene=new T.Scene();
  scene.background=new T.Color(0x9dbfda);
  const shell=buildHomeScene(scene,city,home.style);
  const camera=new T.PerspectiveCamera(57,1,.045,90),plan=new T.OrthographicCamera(-6,6,5,-5,.1,75);
  const up=new T.Vector3(),cast=new T.Raycaster(),pointer=new T.Vector2(),floor=new T.Plane(new T.Vector3(0,1,0),0);
  const actors=new Map(),objects=new Map(),keys=new Set(),controller=new AbortController();
  const listen=(node,type,fn,opts)=>node.addEventListener(type,fn,{...opts,signal:controller.signal});
  const grid=new T.GridHelper(10,20,0x408aab,0x407fa4);
  grid.scale.z=.8;grid.material.opacity=.24;grid.material.transparent=true;
  grid.position.y=.039;scene.add(grid);grid.visible=false;
  const tile=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    color:0x35d7f2,transparent:true,opacity:.44,depthTest:false,toneMapped:false,depthWrite:false}));
  tile.rotation.x=-halfPi;tile.renderOrder=40;tile.visible=false;scene.add(tile);
  const frame=new T.LineSegments(new T.EdgesGeometry(tile.geometry),new T.LineBasicMaterial({color:0xf5ffff,depthTest:false,toneMapped:false}));
  frame.renderOrder=41;tile.add(frame);
  let layout=defaultLayout(home),signature=JSON.stringify(layout),draft=null,selection=null,history=[],drag=null,locked=false;
  let yaw=0,pitch=.30,distance=3.25,first=false,axis=[0,0],lastPoseKey="";
  const initial=walkers.find(p=>p.id===id).pose;
  const me={...initial,moving:false};
  const spawn={x:initial.x,z:initial.z};
  let meal=null,setting=null;
  let lampOn=false,exitSpot=null,partyAt=0;
  const calm=typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  const light=new T.PointLight(0xffbd70,0,5.5,1.6);
  light.position.set(0,1.35,0);
  function build(list){
    for(const p of list){
      if(!objects.has(p.kind)){
        const model=buildHomePiece(p.kind,home.style,true);
        model.userData.furniture=p.kind;
        objects.set(p.kind,model);scene.add(model);
        if(p.kind==="lamp")model.add(light);
      }
      const obj=objects.get(p.kind);
      obj.position.set(p.x,0,p.z);obj.rotation.y=p.r*halfPi;
    }
  }
  function syncWalkerPose(force=false){
    const key=[me.x,me.z,me.heading,me.seat,me.moving].join("/");
    if(force||key!==lastPoseKey){sendPose({...me});lastPoseKey=key;}
  }
  function stand(){
    if(!me.seat)return;
    me.seat=null;
    Object.assign(me,exitSpot&&canStand(layout,exitSpot.x,exitSpot.z)?exitSpot:spawn);
    exitSpot=null;
    syncWalkerPose(true);
  }
  function receive(data){
    if(data.partyAt&&!partyAt)notify("홈파티 시작! 잠시 멈추면 같이 춤을 춰요.");
    partyAt=data.partyAt||0;
    meal=data.meal??null;
    if(typeof data.lampOn==="boolean")lampOn=data.lampOn;
    if(data.seatTaken){stand();notify("친구가 먼저 사용 중이에요.");}
    if(!draft){
      const incoming=defaultLayout(data.home),key=JSON.stringify(incoming);
      if(signature!==key){
        signature=key;layout=incoming;home=data.home;build(layout);
        if(me.seat)Object.assign(me,restPoint(layout,me.seat));
        else if(!canStand(layout,me.x,me.z))Object.assign(me,spawn);
        syncWalkerPose();
      }
    }
    const left=new Set(actors.keys());
    for(const p of data.walkers){
      left.delete(p.id);
      if(!actors.has(p.id)){
        const model=walkerModels.create(p.coat??0x4785b5,p.id===id?"":p.nickname,labelSprite,p.nickname);
        if(model.label)model.label.scale.multiplyScalar(.58);
        scene.add(model.group);actors.set(p.id,{model,at:{...p.pose}});
      }
      actors.get(p.id).target=p;
    }
    for(const key of left){walkerModels.dispose(actors.get(key).model);actors.delete(key);}
  }
  build(layout);receive({walkers,home});
  function editUI(){
    if(!draft)return;
    const piece=draft.find(p=>p.kind===selection);
    const {w,d}=pieces[selection];
    const error=layoutIssue(home,draft);
    tile.position.set(piece.x,.056,piece.z);
    tile.scale.set((piece.r%2?d:w)+.1,(piece.r%2?w:d)+.1,1);
    tile.material.color.set(error?0xff3434:0x00c3ff);
    changeSelection(draft,selection,error,history.length);
  }
  function finish(saved){
    if(saved){home=saved;layout=defaultLayout(home);signature=JSON.stringify(layout);}
    drag=draft=selection=null;history=[];locked=false;
    tile.visible=grid.visible=false;build(layout);
    if(!canStand(layout,me.x,me.z))Object.assign(me,spawn);
    syncWalkerPose();
  }
  function clearMotion(){
    keys.clear();axis=[0,0];me.moving=false;drag=null;
    syncWalkerPose();
  }
  function begin(){
    if(!own||draft)return;
    stand();clearMotion();draft=layout.map(p=>({...p}));selection=draft[0].kind;
    grid.visible=tile.visible=true;editUI();
  }
  function checkpoint(){
    history.push(draft.map(p=>({...p})));
    if(history.length>64)history.shift();
  }
  function select(kind){
    if(!draft||locked||!objects.has(kind))return;
    selection=kind;editUI();
  }
  function change(action){
    if(!draft||locked)return;
    if(action==="undo"){if(history.length)draft=history.pop();}
    else{
      checkpoint();
      const p=draft.find(obj=>obj.kind===selection);
      if(action==="reset")draft=defaultLayout({furniture:home.furniture});
      else if(action==="rotate")p.r=(p.r+1)%4;
      else if(Array.isArray(action)){p.x=snap(p.x+action[0]);p.z=snap(p.z+action[1]);}
    }
    build(draft);editUI();
  }
  function floorPoint(e){
    const rect=surface.getBoundingClientRect();
    pointer.set((e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height);
    cast.setFromCamera(pointer,plan);
    return cast.ray.intersectPlane(floor,new T.Vector3());
  }
  function movePiece(x,z){
    const p=draft.find(a=>a.kind===selection),{w,d}=pieces[selection];
    const a=5-(p.r%2?d:w)/2,b=4-(p.r%2?w:d)/2;
    p.x=clamp(snap(x),-a,a);p.z=clamp(snap(z),-b,b);
    build(draft);editUI();
  }
  listen(surface,"pointerdown",e=>{
    if(locked||drag||e.button!==0)return;
    surface.setPointerCapture(e.pointerId);document.activeElement?.blur();
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    if(!draft)return;
    const point=floorPoint(e);
    const hit=cast.intersectObjects([...objects.values()],true).find(h=>h.object.visible&&!h.object.userData.contactShadow);
    let node=hit?.object;
    while(node&&!node.userData.furniture)node=node.parent;
    if(node){
      select(node.userData.furniture);
      const p=draft.find(a=>a.kind===selection);
      drag.dx=point.x-p.x;drag.dz=point.z-p.z;
    }else{
      checkpoint();drag.recorded=true;drag.dx=drag.dz=0;
      movePiece(point.x,point.z);
    }
  });
  listen(surface,"pointermove",e=>{
    if(!drag||drag.id!==e.pointerId||locked)return;
    if(draft){
      if(!drag.recorded){
        if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;
        checkpoint();drag.recorded=true;
      }
      const p=floorPoint(e);
      movePiece(p.x-drag.dx,p.z-drag.dz);
    }else{
      yaw-=(e.clientX-drag.x)*.006;
      pitch=clamp(pitch+(e.clientY-drag.y)*.004,first?-.85:.07,first?.95:.93);
      drag.x=e.clientX;drag.y=e.clientY;
    }
  });
  listen(surface,"lostpointercapture",e=>{if(drag?.id===e.pointerId)drag=null;});
  listen(surface,"wheel",e=>{
    e.preventDefault();
    if(!draft&&!first)distance=clamp(distance+e.deltaY*.003,2.05,5.7);
  },{passive:false});
  function switchView(){
    first=!first;pitch=first?.08:.33;
    if(first)yaw=me.heading*Math.PI/180;
  }
  function move(dt){
    const x=axis[0]+Number(keys.has("KeyD")||keys.has("ArrowRight"))-Number(keys.has("KeyA")||keys.has("ArrowLeft"));
    const z=axis[1]+Number(keys.has("KeyS")||keys.has("ArrowDown"))-Number(keys.has("KeyW")||keys.has("ArrowUp"));
    const l=Math.hypot(x,z);
    if(l>.08&&me.seat)stand();
    const speed=dt*2.65/Math.max(1,l);
    const dx=(x*Math.cos(yaw)-z*Math.sin(yaw))*speed,dz=(x*Math.sin(yaw)+z*Math.cos(yaw))*speed;
    const oldX=me.x,oldZ=me.z;
    if(l>.08){
      if(canStand(layout,me.x+dx,me.z))me.x+=dx;
      if(canStand(layout,me.x,me.z+dz))me.z+=dz;
      me.heading=Math.atan2(dx,-dz)*180/Math.PI;
    }
    if(first&&!me.seat)me.heading=yaw*180/Math.PI;
    me.moving=oldX!==me.x||oldZ!==me.z;
    syncWalkerPose();
  }
  function action(){
    if(draft||locked)return null;
    const busy=new Set();
    for(const [key,a] of actors)if(key!==id&&a.target.pose.seat)busy.add(a.target.pose.seat);
    return homeAction(layout,me,busy);
  }
  function sit(){
    const side=action();
    if(side==="stand"){stand();return;}
    if(side==="lamp"){
      lampOn=!lampOn;sendLamp(lampOn);return;
    }
    if(!side||side==="exit")return;
    const point=restPoint(layout,side);
    if(!point)return;
    exitSpot={x:me.x,z:me.z,heading:me.heading};
    clearMotion();Object.assign(me,point,{seat:side});
    if(first)yaw=me.heading*Math.PI/180;
    syncWalkerPose();
  }

  function cook(clock){
    if(!draft)return tableAction(me,layout.find(p=>p.kind==="table"),meal,clock,id);
  }
  function render(now,clock,dt){
    const next=panState(meal,clock);
    if(setting!==next&&objects.has("table")){
      setting=next;setTableMeal(objects.get("table"),home.style,next);
    }
    if(!draft)move(dt);
    const ratio=surface.clientWidth/Math.max(1,surface.clientHeight)||1;
    camera.aspect=ratio;camera.fov=first?72:ratio<.78?59:56;camera.updateProjectionMatrix();
    const forwardX=Math.sin(yaw),forwardZ=-Math.cos(yaw);
    if(first){
      const bed=inBed(me.seat);
      camera.position.set(me.x-(bed?.99*forwardX:0),bed?1.04:me.seat?1.18:1.47,me.z-(bed?.99*forwardZ:0));
      camera.lookAt(me.x+forwardX,camera.position.y-Math.tan(pitch),me.z+forwardZ);
    }else{
      const arm=Math.cos(pitch)*(ratio<.78?Math.min(3.12,distance):distance);
      camera.position.set(me.x-forwardX*arm,Math.min(3.46,1+Math.sin(pitch)*distance),me.z-forwardZ*arm);
      camera.lookAt(me.x,me.seat?.8:1,me.z);
    }
    const cam=draft?plan:camera;
    if(draft){
      const span=Math.max(4.55,5.4/ratio);
      Object.assign(plan,{top:span,bottom:-span,left:-span*ratio,right:span*ratio});
      plan.position.set(0,16,5.7);plan.lookAt(0,0,0);plan.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();up.set(0,1,0).applyQuaternion(cam.quaternion);
    for(const [key,{model,at,target}] of actors){
      model.group.visible=!draft&&!(first&&key===id);
      if(!model.group.visible)continue;
      const remote=target.pose;
      if(key===id)Object.assign(at,me);
      else{
        const f=1-Math.exp(-dt*12),dx=remote.x-at.x,dz=remote.z-at.z;
        at.x+=dx*f;at.z+=dz*f;at.heading=remote.heading;at.seat=remote.seat;
        at.moving=!at.seat&&dx*dx+dz*dz>.001;
      }
      if(at.seat)Object.assign(at,restPoint(layout,at.seat));
      const resting=inBed(at.seat);
      const p={...target.avatar,id:key,x:origin.x+at.x,y:origin.y+at.z,heading:at.heading,stepping:at.moving,
        vx:at.moving?2.5:0,vy:0,chat:target.chat};
      const seat=at.seat&&!resting?{x:p.x,y:p.y,heading:at.heading,base:at.seat==="chair"?.009:.018}:null;
      if(partyAt&&!draft&&!at.moving&&!resting){
        const beat=(clock-partyAt)%14400;
        const dance=!at.seat&&beat<10800;
        p.gesture={kind:dance?"dance":"cheer",at:clock-beat%3600};
        if(at.seat)p.item={kind:"sikhye",remaining:2,started:clock-beat%3600};
      }
      const eaten=meal?.served?.[key];
      if(eaten&&clock-eaten<1300&&!resting){
        p.gesture=null;p.item={kind:"hotteok",remaining:0,started:eaten};
      }
      walkerModels.update(model,p,{now,clock,delta:dt,seat,turnEase:1-Math.exp(-dt*17),emojiTexture,chatTexture});
      // Keep the label upright while the body follows the mattress. The head
      // rests on the pillow at the negative local Z end of the bed.
      if(resting){
        model.body.position.y=.758;
        model.body.rotation.x=-halfPi;
        model.chest.rotation.x+=.20;
        model.headJoint.rotation.x+=.08;
        if(model.label)model.label.position.set(0,1.32,-.93);
      }else if(model.label)model.label.position.z=0;
      model.shadow.visible=!at.seat;
      if(model.chatSprite){
        if(!model.chatSprite.userData.indoor){
          model.chatSprite.scale.multiplyScalar(.56);
          model.chatSprite.userData.indoor=true;
        }
        walkerModels.placeChat(model,up);
      }
    }
    const party=partyAt&&!draft;
    if(party)light.color.setHSL(calm?.59:((clock-partyAt)/12500)%1,.74,.65);
    else light.color.setHex(0xffbd70);
    const level=party?6.4:lampOn?4.2:0;
    light.intensity+=(level-light.intensity)*(1-Math.exp(-dt*15));
    shell.update(cam);renderer.render(scene,cam);
  }
  function dispose(){
    controller.abort();
    for(const {model} of actors.values())walkerModels.dispose(model);
    for(const model of objects.values())release(model);
    release(tile);release(grid);
    shell.dispose();viewport.restore();
  }
  return {render,dispose,receive,begin,finish,change,select,clearMotion,keys,action,sit,cook,switchView,
    stick:(x,z)=>{axis=[x,z];},lock:value=>{locked=value;},
    get lampOn(){return lampOn;},get draft(){return draft;},get error(){return draft?layoutIssue(home,draft):"";}};
}
