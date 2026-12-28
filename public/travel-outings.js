import {poolTable} from "./travel-pool.js";
// Local sightseeing sessions keep the shared avatar and inventory at the departure point.
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const read=k=>{try{return localStorage.getItem("yuram-outing:"+k)}catch{return null}};
const save=(k,v)=>{try{localStorage.setItem("yuram-outing:"+k,String(v))}catch{}};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function outings({city,me,host,toast,playable,ready,reset,photo,clock,cycling}){
  const panel=document.createElement("dialog"),bar=document.createElement("div");
  panel.id="outing-panel";panel.dataset.nativeTouch="";
  bar.id="outing-timer";bar.hidden=true;bar.dataset.nativeTouch="";
  document.body.append(panel);host.append(bar);
  const css=document.createElement("style");
  css.textContent=`
    #outing-panel{color:#f5fbff;background:#0a2239ef;width:min(355px,91vw);padding:17px;border:1px solid #c4eaff66;border-radius:23px;box-sizing:border-box;max-height:85dvh;overflow:auto;font:600 14px/1.45 system-ui}
    #outing-panel::backdrop{background:#00182a55}
    #outing-panel h2{font:800 21px system-ui;margin:0 0 11px}
    #outing-panel p{margin:6px 0 15px;color:#bce4ff}
    #outing-panel button,#outing-timer button{background:#164467e8;color:white;display:block;font:700 14px system-ui;padding:11px 14px;border-radius:14px;min-height:42px;border:1px solid #98dcff70;margin:6px 0;width:100%;touch-action:none}
    #outing-panel button:hover,#outing-panel button:active,#outing-panel button.held{background:#007fcb}
    #outing-panel.explore{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:space-between;max-height:none;max-width:none;width:100%;height:100%;padding:calc(14px + env(safe-area-inset-top)) 8px calc(18px + env(safe-area-inset-bottom));margin:0;background:transparent;border:0;box-shadow:none;overflow:hidden;border-radius:0}
    #outing-panel.explore::backdrop{background:transparent}
    #outing-panel .controls,#outing-panel .status,#outing-timer{display:flex;align-items:center;gap:6px;border-radius:18px;background:#071c34db;padding:6px 10px;color:white;font:700 14px system-ui}
    #outing-panel .controls{max-width:96vw;flex-wrap:wrap;justify-content:center}
    #outing-panel .controls button,#outing-timer button{margin:0;width:auto}
    #outing-timer{position:absolute;top:18%;left:50%;transform:translateX(-50%);z-index:9;white-space:nowrap}
    #outing-timer[hidden]{display:none}
    #outing-panel.dive{background:linear-gradient(#21bdde28,#00648c80)}
    #outing-panel .heat{border-radius:9px;height:12px;background:linear-gradient(90deg,#427899 64%,#3be4a3 64% 82%,#f16d49 82%);margin:18px 0}
    #outing-panel .heat i{display:block;height:20px;width:4px;position:relative;top:-4px;background:white}
    .scene-wrap.outing-view>:not(#game):not(canvas){visibility:hidden}
  `;document.head.append(css);
  let ride=null,trial=null,pool=null,job=null,down=new Set(),last=0;
  const keyMap={ArrowLeft:"left",KeyA:"left",ArrowRight:"right",KeyD:"right",KeyW:"up",ArrowUp:"up",KeyS:"down",ArrowDown:"down",Space:"act"};
  function button(label,fn,parent=panel){
    const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=fn;parent.append(b);return b;
  }
  function title(label,hint){
    panel.replaceChildren();const h=document.createElement("h2"),p=document.createElement("p");
    h.textContent=label;p.textContent=hint;panel.append(h,p);
  }
  const clean=()=>{ride?.dispose?.();ride=null;pool=null;job=null;down.clear();panel.className="";host.classList.remove("outing-view");reset()};
  panel.addEventListener("close",clean);
  function release(){down.clear();for(const b of panel.querySelectorAll(".held"))b.classList.remove("held")}
  window.addEventListener("blur",release);
  for(const name of ["keydown","keyup"])panel.addEventListener(name,e=>{
    if(!ride||!keyMap[e.code])return;
    e.stopPropagation();e.preventDefault();const key=keyMap[e.code];
    if(name==="keydown"){down.add(key);if(key==="act"&&!e.repeat)act()}else down.delete(key);
  });
  function hint(message){
    const p=panel.querySelector("p");if(p){p.textContent=message;p.setAttribute("role","status")}
  }
  function endTrial(message){bar.hidden=true;trial=null;if(message)toast(message)}
  function startTrial(kind){
    const bike=kind==="bike",need=bike?cycling():me.daeguRide?.kind==="car"&&!me.daeguRide.driver;
    if(!need)return hint(bike?"강정보에서 자전거를 먼저 타세요.":"운전석에 올라 출발해 주세요.");
    if(bike&&dist(me,{x:38471,y:43173})>1400)return hint("강정보 디아크 주변에서 출발해 주세요.");
    if(!bike&&!(clock().night>.42))return hint("야간에 출발할 수 있어요. 설정에서 밤을 선택하세요.");
    const length=bike?800:2000;
    trial={kind,remaining:length,prev:{x:me.x,y:me.y},elapsed:0,start:performance.now()};
    bar.replaceChildren(document.createElement("span"));button("종료",()=>endTrial(),bar);bar.hidden=false;panel.close();
  }
  function race(now){
    const t=trial,bike=t.kind==="bike";
    if(!ready()||!(bike?cycling():me.daeguRide?.kind==="car"&&!me.daeguRide.driver))return endTrial("하차로 기록을 종료했어요.");
    const d=dist(t.prev,me),dt=(now-t.start)/1000;
    if(d>Math.max(6,Math.min(.4,dt)*(bike?22:90)+3))return endTrial("위치가 변경되어 기록을 중단했어요.");
    t.start=now;t.prev.x=me.x;t.prev.y=me.y;t.elapsed+=Math.max(0,dt);
    if(d>.005)t.remaining-=d;

    bar.firstChild.textContent=Math.ceil(Math.max(0,t.remaining))+" m · "+t.elapsed.toFixed(1)+"초";
    if(t.remaining<=0){
      const best=Number(read(t.kind)),pb=!best||t.elapsed<best;if(pb)save(t.kind,t.elapsed);
      endTrial((pb?"새 최고 기록! ":"완주! ")+t.elapsed.toFixed(1)+"초");
    }
  }
  function grill(fish){
    const name=fish?read("fish"):"캠핑 바비큐";
    if(!name)return hint("영일대에서 물고기를 먼저 잡아 주세요.");
    if(!fish&&dist(me,{x:38471,y:43173})>1200)return hint("디아크 주변 강변에서 이용할 수 있어요.");
    title(name+" 굽기","초록색에 맞춰 앞뒤로 한 번씩 뒤집으세요.");
    const meter=document.createElement("div"),cursor=document.createElement("i");meter.className="heat";meter.append(cursor);panel.append(meter);
    job={cursor,start:performance.now(),flips:0};
    const flip=button("뒤집기",()=>{
      if(!job)return;
      if(job.progress>=.64&&job.progress<=.82){
        if(++job.flips===2){
          if(fish)save("fish","");
          job=null;title(name+" 완성","노릇하게 잘 익었어요. 여행 기록에 요리 횟수가 추가됐어요.");
          save("cooked",Number(read("cooked"))+1);button("마치기",()=>panel.close());return;
        }
        flip.textContent="반대쪽 익히기";
      }else{job.flips=0;flip.textContent="다시 뒤집기"}
      job.start=performance.now();job.progress=0;
    });
    button("그만 굽기",()=>panel.close());
  }
  function act(){
    if(!ride)return;
    if(ride.kind==="board"&&ride.speed>6&&ride.jump<=0)ride.jump=.9;
    if(ride.kind==="dive"&&ride.near&&ride.found<6){ride.found++;ride.near=false}
  }
  function launch(kind){
    if(!playable())return hint("실외에서 탈것을 내리고 체험을 시작하세요.");
    const inn=kind==="inn",balloon=kind==="balloon"||inn,dive=kind==="dive";
    if(inn&&dist(me,{x:29807,y:21639})>390)return hint("황리단길에서 시작해 주세요.");
    if(!inn&&(balloon?dist(me,{x:30609,y:22169})>750:dist(me,{x:10045,y:6000})>440))
      return hint(balloon?"첨성대 일대에서 출발해 주세요.":"영일대 해변에서 출발해 주세요.");
    ride={kind,x:balloon?me.x:10130,y:balloon?me.y:6000,h:balloon?1.5:dive?-1.4:1.32,
      pan:balloon?Math.atan2(30630.3-me.x,me.y-22144)*180/Math.PI:0,speed:0,jump:0,found:0,elapsed:0,high:0};
    ride.sea=!balloon;ride.draw=drawRide;
    panel.replaceChildren();panel.className="explore"+(dive?" dive":"");host.classList.add("outing-view");panel.focus();
    const label=document.createElement("div"),keys=document.createElement("div");label.className="status";keys.className="controls";panel.append(label,keys);ride.label=label;
    if(inn){
      ride.pan=0;ride.h=1.35;ride.hour=17;
      for(const [time,name] of [[17,"입실"],[22,"밤"],[5,"새벽"],[8,"아침"]])button(name,()=>ride.hour=time,keys);
      button("퇴실",()=>panel.close(),keys);return;
    }
    for(const [key,name] of [["left","◀"],["up",balloon?"상승":"가속"],["down",balloon?"하강":"감속"],["right","▶"]]){
      const b=button(name,null,keys);
      b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);down.add(key);b.classList.add("held")};
      b.onlostpointercapture=()=>{down.delete(key);b.classList.remove("held")};
    }
    if(dive||kind==="board")button(dive?"채집":"점프",act,keys);
    button("돌아가기",()=>panel.close(),keys);
  }
  function update(now,state){
    const dt=last?clamp((now-last)/1000,0,.08):0;last=now;
    if(trial)race(now);
    if(!panel.open)return;
    if(!ready()){panel.close();return}
    if(ride&&!playable()){panel.close();return}
    if(pool){pool(now);return}
    if(job){
      job.progress=(now-job.start)/(job.flips?1050:1400);
      if(job.progress>=1){job.start=now;job.progress=0;job.flips=0;panel.querySelector("button").textContent="다시 뒤집기"}
      job.cursor.style.left=job.progress*100+"%";return;
    }
    const r=ride;if(!r)return;
    const turn=Number(down.has("right"))-Number(down.has("left")),thrust=Number(down.has("up"))-Number(down.has("down"));
    const balloon=r.kind==="balloon",dive=r.kind==="dive",board=r.kind==="board";
    r.bank=(r.bank??0)+(turn-(r.bank??0))*(1-Math.exp(-dt*5));
    r.elapsed+=dt;r.pan+=turn*dt*(balloon?51:79);
    const angle=r.pan*Math.PI/180;
    if(r.kind==="inn"){
      r.hour=(r.hour+dt*.32)%24;
      r.label.textContent="황리단길  ·  한옥에서 쉬기  "+String(Math.floor(r.hour)).padStart(2,"0")+":"+String(Math.floor(r.hour%1*60)).padStart(2,"0");
      r.pan=clamp(r.pan,-40,40);
      state.environment={...state.environment,time:r.hour};
    }else if(balloon){
      r.speed+=(thrust*7-r.speed)*(1-Math.exp(-dt*1.7));
      r.h=clamp(r.h+r.speed*dt,1.5,108);r.high=Math.max(r.high,r.h);
      r.x=me.x+Math.sin(r.elapsed*.095)*Math.min(22,r.h*.26);
      r.y=me.y+(Math.cos(r.elapsed*.1)-1)*Math.min(11,r.h*.13);
      r.label.textContent="열기구  ·  고도 "+Math.round(r.h)+" m  ·  최고 "+Math.round(r.high)+" m";
    }else{
      const max=dive?3.6:board?13:22;
      r.speed=clamp(r.speed+dt*(thrust*(max*.67)-r.speed*(thrust===0?.68:.26)-Math.abs(turn)*r.speed*.22),0,max);
      r.x=clamp(r.x+Math.sin(angle)*r.speed*dt,10105,10295);r.y=clamp(r.y-Math.cos(angle)*r.speed*dt,5760,6210);
      r.jump=Math.max(0,r.jump-dt);
      const targetX=10130+Math.sin(r.found*2.8)*13,targetY=5988-r.found*16;
      const dx=targetX-r.x,dy=targetY-r.y,distance=Math.hypot(dx,dy);
      r.near=distance<4;
      const delta=Math.atan2(Math.sin(Math.atan2(dx,-dy)-angle),Math.cos(Math.atan2(dx,-dy)-angle));
      if(!dive&&r.near&&r.found<6){r.found++;if(r.found===6)r.finish=r.elapsed}
      r.target={x:targetX,y:targetY};
      if(r.found===6){r.finish??=r.elapsed;r.label.textContent="완료  ·  "+r.finish.toFixed(1)+"초  ·  자유 탐험"}
      else r.label.textContent=(dive?"조개 ":board?"보드 ":"부표 ")+r.found+"/6  ·  "+(r.near&&dive?"채집하세요":(Math.abs(delta)<.16?"↑":delta<0?"◀":"▶")+" "+Math.ceil(distance)+" m")+"  ·  "+Math.round(r.speed*3.6)+" km/h";
    }
    state.excursion=r;
    state.photoCamera={x:r.x,y:r.y,pan:r.pan,tilt:balloon?Math.min(58,6+r.h*.945):dive?10:7,height:r.h,fov:balloon?68:70+r.speed*.52};
    state.photoCapture=true;state.firstPerson=false;
  }
  function open(){
    if(!ready()||panel.open||ride)return;
    if(trial){toast("기록 측정을 먼저 종료하세요.");return}
    reset();title("여행 체험",["서울","포항","경주","대구"][["seoul","pohang","gyeongju","daegu"].indexOf(city)]+"  ·  "+(city==="daegu"?"실제 주행 거리로 개인 기록에 도전하세요.":"지역 체험은 혼자 즐기며 돌아가면 원래 위치로 복귀해요."));
    if(city==="pohang"){
      button("영일대  ·  제트스키 부표 도전",()=>launch("jet"));
      button("영일대  ·  웨이크보드 점프",()=>launch("board"));
      button("영일대  ·  잠수와 조개 채집",()=>launch("dive"));
      button("방금 잡은 물고기 굽기",()=>grill(true));
    }
    if(city==="gyeongju")button("첨성대  ·  열기구 전망 비행",()=>launch("balloon"));
    if(city==="gyeongju")button("황리단길  ·  한옥에서 쉬기",()=>launch("inn"));
    if(city==="daegu"){
      for(const [kind,title] of [["car","야간 드라이브 2 km"],["bike","강정보 자전거 800 m"]])
        button(title+(read(kind)?"  ·  "+Number(read(kind)).toFixed(1)+"초":""),()=>startTrial(kind));
      button("강정보  ·  캠핑 바비큐",()=>grill(false));
    }
    if(city==="seoul"){
      button("포켓볼  ·  여섯 공 연습",()=>{pool=poolTable(panel,title,button,read,save)});
      if(read("bowling"))panel.querySelector("p").textContent+=" · 볼링 최고 "+read("bowling")+"점";
    }
    if(read("cooked"))panel.querySelector("p").textContent+=" · 요리 "+read("cooked")+"회";
    button("여행 네 컷  ·  사진 모드 열기",()=>{panel.close();photo()});
    button("닫기",()=>panel.close());panel.showModal();
  }
  return {open,update};
}

// Create only on first frame. No extra scene, renderer or textures outside a session.
function drawRide(T,scene,camera,wx,wz,water){
  const r=this,balloon=r.kind==="balloon",dive=r.kind==="dive",board=r.kind==="board";
  if(!r.objects){
    const cockpit=new T.Group(),marker=new T.Group(),root=new T.Group();
    root.add(cockpit,marker);scene.add(root);
    const materials=new Map();
    function part(parent,g,color,x,y,z){
      if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.6}));
      const m=new T.Mesh(g,materials.get(color));parent.add(m);m.position.set(x,y,z);return m;
    }
    function rod(parent,a,b,radius,color){
      const p=new T.Vector3(...a),q=new T.Vector3(...b),d=q.clone().sub(p);
      const m=part(parent,new T.CylinderGeometry(radius,radius,d.length(),10),color,...p.lerp(q,.5).toArray());
      m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return m;
    }
    if(r.kind==="inn"){
      // All timber framing shares one instanced draw call.
      const pieces=[];
      const timber=(w,h,d,color,x,y,z)=>pieces.push({w,h,d,color,x,y,z});
      for(const side of [-1,1]){
        timber(4,2,.06,0x81451e,side*3.24,0,-1.25);
        timber(.54,1.8,.04,0xf3cb92,side*1.04,0,-1.25);
        for(let i=0;i<5;i++)timber(.024,1.8,.06,0x7a431b,side*(.8+i*.11),0,-1.23);
        for(let i=0;i<9;i++)timber(.56,.024,.07,0x844a26,side*1.04,-.78+i*.19,-1.23);
        timber(.12,1.9,.12,0x582c18,side*.79,0,-1.18);
        timber(10,.28,.12,0x692f16,0,side*.81,-1.18);
      }
      timber(10,.16,.8,0xb07541,0,-.73,-1.06);
      const wood=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),pieces.length);
      const matrix=new T.Matrix4(),color=new T.Color();
      pieces.forEach(({w,h,d,color:tint,x,y,z},i)=>{
        wood.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));wood.setColorAt(i,color.setHex(tint));
      });
      cockpit.add(wood);
      const cup=part(cockpit,new T.CylinderGeometry(.08,.062,.119,20),0x96b3ae,.4,-.58,-1);
      part(cup,new T.CircleGeometry(.069,20),0x8b5324,0,.061,0).rotation.x=-Math.PI/2;
    }else if(balloon){
      rod(cockpit,[-1.13,-.71,-1.14],[1.13,-.71,-1.14],.073,0xac5824);
      for(const sign of [-1,1]){
        rod(cockpit,[sign*1.03,-.74,-1.14],[sign*1.48,2,-1.4],.038,0x582b1a);
        rod(cockpit,[sign*1.03,-.7,-1.14],[sign*.84,.96,-1.39],.016,0xf9d792);
      }
      part(cockpit,new T.BoxGeometry(2.12,.3,.085),0xd09149,0,-.9,-1.14);
    }else if(dive){
      const sand=part(root,new T.PlaneGeometry(380,600,1,1),0x93b8ac,wx(10200),-3.5,wz(6000));sand.rotation.x=-Math.PI/2;
      const c=document.createElement("canvas");c.width=c.height=256;
      const g=c.getContext("2d"),pixels=g.createImageData(256,256);
      for(let y=0;y<256;y++)for(let x=0;x<256;x++){
        const u=x*Math.PI/128,v=y*Math.PI/128,k=(x+256*y)*4;
        const light=Math.sin(4*u+2*Math.cos(v*3))+Math.cos(6*v+Math.sin(4*u));
        const l=168+Math.random()*32+16*Math.cos(7*v+Math.sin(3*u))+52*Math.exp(-18*light*light);
        pixels.data.set([l*.83,l,l*.94,255],k);
      }
      g.putImageData(pixels,0,0);
      const map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(54,85);sand.material.map=map;
      const shell=part(marker,new T.SphereGeometry(.53,16,10),0xffce88,0,.25,0);shell.scale.set(1,.75,.42);
      for(let i=-3;i<=3;i++)rod(marker,[0,-.09,.04],[Math.sin(i*.4)*.48,.24+.32*Math.cos(i*.4),.17],.036,0xff9356);
      const glow=part(marker,new T.TorusGeometry(.7,.036,6,30),0xfffcda,0,.22,0);glow.material.emissive.setHex(0xe6a524);
      const stones=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({color:0x367680}),300);
      const o=new T.Object3D();
      for(let i=0;i<300;i++){
        const s=.1+.45*Math.abs(Math.sin(i*7));o.scale.set(s*1.6,s*.7,s);
        o.rotation.set(i,i*5,i*3);o.position.set(wx(10130+Math.sin(i*71)*32),-3.47,wz(5947+Math.cos(i*42)*64));o.updateMatrix();stones.setMatrixAt(i,o.matrix);
      }
      root.add(stones);
      const sea=part(cockpit,new T.SphereGeometry(33,20,12),0x087da2,0,0,0);sea.material.side=T.BackSide;
      r.school=[];
      for(let i=0;i<6;i++){
        const fish=part(marker,new T.SphereGeometry(.17,9,6),i%2?0x7fe9ed:0xffb451,i-3,1+i*.2,-3);fish.scale.set(1.7,.92,.56);
        const tail=part(fish,new T.ConeGeometry(.14,.16,4),0xffce78,-.16,0,0);tail.rotation.z=-Math.PI/2;
        r.school.push(fish);
      }
    }else{
      const hull=part(cockpit,new T.SphereGeometry(1,24,16),board?0x0dbad7:0x1574ce,0,board?-1.03:-.85,-.92);
      hull.scale.set(board?.29:.46,board?.055:.33,board?.77:1.04);
      for(const sign of [-1,1]){
        rod(cockpit,[sign*.09,board?-1:-.65,-.92],[sign*.063,board?-1:-.71,board?-1.6:-1.78],.024,0xffdd67);
        rod(cockpit,[sign*.18,-.38,-.72],[sign*.41,-.38,-.69],.039,0x102741);
        if(board)rod(cockpit,[sign*.24,-.38,-.72],[0,-.04,-7],.009,0xffbf43);
      }
      rod(cockpit,[-.24,-.38,-.72],[.24,-.38,-.72],.031,0xc5e0ed);
      if(!board){
        rod(cockpit,[0,-.38,-.72],[0,-.8,-1.28],.103,0x12233f);
        const dash=part(cockpit,new T.BoxGeometry(.29,.15,.09),0x203752,0,-.4,-.68);dash.rotation.x=-.52;
        const dial=part(dash,new T.CircleGeometry(.062,32),0x9ae9ef,0,0,.046);
        r.needle=part(dial,new T.BoxGeometry(.007,.052,.002),0xff5637,0,0,.002);
        r.needle.geometry.translate(0,.021,0);
      }
      part(marker,new T.CylinderGeometry(.31,.52,1.25,16),0xff4a17,0,.5,0);
      part(marker,new T.CylinderGeometry(.399,.445,.24,16),0xfff6c9,0,.5,0);
      part(marker,new T.TorusGeometry(.66,.064,8,36),0xffdc40,0,1.92,0);
    }
    r.objects={cockpit,marker};
    r.dispose=()=>{
      root.removeFromParent();
      root.traverse(o=>{o.geometry?.dispose();if(o.isInstancedMesh){o.dispose();o.material.dispose()}});
      materials.forEach(m=>{m.map?.dispose();m.dispose()});r.objects=null;
    };
  }
  if(dive)r.school.forEach((m,i)=>{
    const a=r.elapsed*.54+i*1.9;
    m.position.set(4*Math.sin(a),1.38+.55*Math.sin(a*2.8),-1.9+2*Math.cos(a));
    m.rotation.y=a+Math.sin(12*a)*.14;
  });
  const {cockpit,marker}=r.objects;
  if(r.needle)r.needle.rotation.z=2.15-r.speed*.194;
  cockpit.position.copy(camera.position);cockpit.quaternion.copy(camera.quaternion);
  if(r.kind!=="inn")cockpit.rotateZ(Math.sin(r.elapsed*3)*.008+r.bank*.09);
  marker.visible=!!r.target&&r.found<6;
  if(marker.visible){
    const x=wx(r.target.x),z=wz(r.target.y);
    marker.position.set(x,dive?-3.12:water(x,z),z);marker.lookAt(camera.position.x,marker.position.y,camera.position.z);
  }
}