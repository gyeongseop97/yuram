import {properties} from "./economy-trade.js";
import {pieces,inBed} from "./home-layout.js";

const paths={
  party:"M4 20 8 8l8 8-12 4Zm8-15 1-3m4 6 4-3m-2 7 3-1M6 14l4 4",
  house:"M2 11 12 3l10 8 M5 10v11h14V10 M10 21v-7h4v7",
  chair:"M5 11V6q0-3 3-3h8q3 0 3 3v5 M3 10q-2 0-2 2v4q0 3 3 3h16q3 0 3-3v-4q0-2-2-2t-2 2v3H5v-3q0-2-2-2 M5 19v2m14-2v2",
  invite:"M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M2 21v-2q0-4 4-4h6q4 0 4 4v2 M19 7v6m-3-3h6",
  exit:"M12 4H5q-2 0-2 2v12q0 2 2 2h7 M10 12h12m-5-5 5 5-5 5",
  chat:"M5 4h14q3 0 3 3v8q0 3-3 3H9l-5 3v-3q-2 0-2-3V7q0-3 3-3Z M7 11h.1m4.9 0h.1m4.9 0h.1",
  send:"M22 2 2 10l9 3 3 9zM11 13 22 2",
  close:"m6 6 12 12m0-12L6 18",
  reset:"M3 10a9 9 0 1 1 1 7 M3 4v6h6M12 7v5l3 2",
  undo:"M8 4 2 10l6 6 M2 10h13a6 6 0 0 1 6 6v4",
  rotate:"M3 12a9 9 0 1 0 3-7L3 8m0-5v5h5 M9 9h6v6H9Z",
  eye:"M2 12Q12-3 22 12 12 27 2 12Z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  table:"M2 9h20v4H2ZM5 13v7m14-7v7M8 9V5h4v4",
  bed:"M2 5v14m0-3h20v3M2 11h17q3 0 3 3v2M5 11V8h5v3",
  lamp:"M8 3h8l4 10H4zM12 13v8m-4 0h8",
  cabinet:"M3 6h18v12H3ZM12 6v12M6 18v3m12-3v3M8 12h1m6 0h1",
  cooler:"M6 2h12v19H6ZM6 9h12m-9 3v3",
  rug:"M4 6h16v12H4ZM1 8h3m-3 4h3m-3 4h3m16-8h3m-3 4h3m-3 4h3M8 12l4-3 4 3-4 3Z",
  plant:"M7 14h10l-1 7H8ZM12 14Q12 3 3 4q0 8 9 8 9-1 9-10-10 1-9 12",
  radio:"M2 7h20v13H2ZM6 7l13-5 M12 13a3 3 0 1 1-6 0 3 3 0 1 1 6 0M16 12h2m-2 3h2",
  shelf:"M4 21V3h16v18M4 12h16M4 19h16M8 12V7m4-1v6m3-5 2 5"
};
const icon=kind=>'<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="'+paths[kind]+'"/></svg>';
const $=id=>document.getElementById("home-"+id);

export function bindHome({session,world,city,request,token,prepare,release,saveLayout,toast,clock}){
  const root=$("room"),ask=$("ask"),input=$("talk").querySelector("input");
  for(const el of root.querySelectorAll("[data-hi]"))el.innerHTML=icon(el.dataset.hi);
  let current=null,invite=null,roster=[],joining=false,saving=false,deadline=0,padId=null;
  const invited=new Map();
  const owner=()=>current?.host===session()?.id;
  const notify=message=>{
    if(root.hidden){toast(message);return;}
    $("message").textContent=message;$("message").hidden=false;deadline=performance.now()+3000;
  };
  async function post(homeVisit,visit=session()){
    const {room,id,key}=visit;
    const response=await request("/api/room",{room,id,key,homeVisit});
    const data=await response.json();
    if(!response.ok&&!data.error)throw Error("방문 요청을 확인하지 못했어요.");
    return data;
  }
  function updateFriends(){
    if(!current||$("list").hidden)return;
    const list=$("online");
    const members=new Set(current.walkers.map(p=>p.id));
    const online=roster.filter(p=>p.id!==session().id);
    const signature=online.map(p=>p.id+":"+members.has(p.id)+":"+p.insideHome+":"+(invited.get(p.id)>clock())).join("/");
    if(list.dataset.last===signature)return;
    list.dataset.last=signature;list.replaceChildren();
    if(!online.length)list.textContent="지금은 같은 서버에 접속한 친구가 없어요.";
    for(const p of online){
      const row=document.createElement("div"),name=document.createElement("span"),button=document.createElement("button");
      row.className="hl-row";name.textContent=p.nickname;
      const status=members.has(p.id)?"방문 중":p.insideHome?"다른 집에 있음":invited.get(p.id)>clock()?"초대 보냄":"";
      button.textContent=status||"초대";button.disabled=!!status;
      if(!status)button.className="hl-blue";
      button.onclick=async()=>{
        const room=current;
        button.disabled=true;
        try{
          const data=await post({type:"invite",target:p.id});
          if(current!==room)return;
          if(data.error){button.disabled=false;notify(data.error);return;}
          invited.set(p.id,clock()+60000);updateFriends();notify(p.nickname+" 님에게 초대를 보냈어요.");
        }catch{button.disabled=false;notify("초대를 보내지 못했어요. 다시 시도해 주세요.");}
      };
      row.append(name,button);list.append(row);
    }
  }
  function outside(data){
    roster=data.walkers.map(({id,nickname,insideHome})=>({id,nickname,insideHome}));
    const next=data.homeInvite;
    if(current){updateFriends();return;}
    if(joining)return;
    if(next&&next.expires>clock()){
      ask.querySelector("strong").textContent=next.name+" 님의 집 초대";
      ask.querySelector("small").textContent=properties[next.city].name+" · "+properties[next.city].city;
      invite=next;ask.hidden=false;
    }else{ask.hidden=true;invite=null;}
  }
  function context(){
    const action=current?.play?.action(),button=$("context");
    button.hidden=!action;
    const meal=current.play.cook(clock()),cook=$("cook");
    cook.hidden=!meal;
    if(meal){
      const text=(meal.action&&!$("pad").offsetWidth?"G · ":"")+meal.label;
      if(cook.textContent!==text)cook.textContent=text;
      cook.disabled=!meal.action||!!current.meal;
    }
    const label=action==="exit"?"나가기":action==="stand"?"일어나기":inBed(action)?"눕기":
      action==="lamp"?(current.play.lampOn?"조명 끄기":"조명 켜기"):"앉기";
    if(button.textContent!==label)button.textContent=label;
  }
  function resetPad(){
    padId=null;$("pad").firstElementChild.style.transform="";
    current?.play?.stick(0,0);
  }
  function finish(message){
    const room=current;
    current=null;invite=null;joining=false;ask.hidden=true;invited.clear();saving=false;
    if(room){
      clearInterval(room.interval);
      if(room.play)room.play.dispose();else room.viewport?.restore();
      root.hidden=true;root.classList.remove("editing");resetPad();input.value="";
      $("list").hidden=$("editor").hidden=$("message").hidden=true;
      $("play").hidden=false;delete $("online").dataset.last;
      release();
    }
    if(message)toast(message);
  }
  function leave(){
    if(!current||saving)return;
    void post({type:"exit"}).catch(()=>{});
    finish();
  }
  function receive(room,data){
    room.walkers=data.walkers;
    const host=data.walkers.find(p=>p.id===room.host);
    $("by").textContent=(owner()?"우리 집":(host?.nickname??"친구")+" 님의 집")+" · "+room.walkers.length+"명";
    updateFriends();
    room.partyAt=data.partyAt||0;
    $("party").setAttribute("aria-pressed",String(!!room.partyAt));
    $("party").querySelector("span").textContent=room.partyAt?"파티 종료":"홈파티";
    room.play.receive(data);
  }
  async function poll(room){
    if(current!==room||room.busy||!room.play)return;
    const now=performance.now();
    if(now<room.next&&!room.chat)return;
    room.busy=true;
    const chat=room.chat,lamp=room.lamp,party=room.party,meal=room.meal;
    room.next=now+(document.hidden?3800:room.changed?160:room.walkers.length>1?300:1150);
    room.changed=false;
    try{
      const data=await post({type:"sync",pose:room.pose,chat,lampOn:lamp,party,meal});
      if(current!==room)return;
      if(data.closed){finish(data.error);return;}
      if(chat===room.chat)room.chat=null;
      if(meal===room.meal)room.meal=undefined;
      if(data.error){notify(data.error);return;}
      if(party===room.party)room.party=undefined;
      if(lamp===room.lamp)room.lamp=undefined;
      else data.lampOn=room.lamp;
      room.failures=0;receive(room,data);
    }catch{
      if(current!==room)return;
      room.next=now+1100;
      if(++room.failures===2)notify("집에 다시 연결하고 있어요.");
      if(room.failures>8)finish("연결이 끊겨 원래 장소로 돌아왔어요.");
    }finally{room.busy=false;}
  }
  async function open(command){
    if(!session()||joining||current)return;
    const visit=session();
    if(!prepare())return;
    joining=true;ask.hidden=true;
    toast("집에 들어가는 중이에요.");
    let entered=false;
    try{
      const {createHomePlay}=await import("./home-play.js");
      if(session()!==visit||!joining)return;
      const data=await post(command,visit);
      if(session()!==visit||!joining)return;
      if(data.error){joining=false;release();toast(data.error);return;}
      entered=true;
      const room=current={host:data.host,walkers:data.walkers,pose:data.walkers.find(p=>p.id===visit.id).pose,next:0,failures:0};
      root.hidden=false;root.focus({preventScroll:true});
      $("title").textContent=properties[data.city].name;
      $("party").hidden=$("edit").hidden=$("friends").hidden=!owner();
      $("pieces").replaceChildren();
      room.viewport=world().homeViewport($("viewport"));
      room.play=createHomePlay({surface:$("viewport"),city:data.city,home:data.home,viewport:room.viewport,
        own:owner(),id:visit.id,walkers:data.walkers,notify,changeSelection,
        sendLamp:value=>{room.lamp=value;room.changed=true;room.next=0;},
        sendPose:pose=>{room.pose=pose;room.changed=true;room.next=Math.min(room.next,performance.now()+155);}});
      receive(room,data);
      room.interval=setInterval(()=>poll(room),85);
      if(!$("pad").offsetWidth)notify("WASD로 이동 · 드래그로 시점 회전 · F 가구 · 거실 테이블에서 G 요리");
      joining=false;
    }catch(err){
      console.error("Home visit",err);
      if(session()!==visit)return;
      if(entered)void post({type:"exit"}).catch(()=>{});
      if(!current)release();
      finish("집에 들어가지 못했어요. 다시 시도해 주세요.");
    }
  }
  function changeSelection(draft,selection,error,undo){
    const list=$("pieces");
    if(!list.children.length)for(const p of draft){
      const btn=document.createElement("button");btn.dataset.kind=p.kind;
      btn.innerHTML="<i>"+icon(({sofa:"chair",desk:"table"})[p.kind]||p.kind)+"</i>";
      btn.append(pieces[p.kind].name);
      btn.onclick=()=>current.play.select(p.kind);list.append(btn);
    }
    for(const b of list.children)b.setAttribute("aria-pressed",String(b.dataset.kind===selection));
    $("tip").textContent=error||"가구를 끌거나 원하는 자리를 눌러 옮기세요.";
    $("tip").toggleAttribute("data-error",!!error);
    $("save").disabled=!!error||saving;$("undo").disabled=!undo;
  }
  function editMode(show,saved=null){
    if(!owner()||saving)return;
    const play=current.play;
    $("list").hidden=$("message").hidden=true;
    root.classList.toggle("editing",show);
    $("play").hidden=show;$("editor").hidden=!show;
    resetPad();
    if(show)play.begin();else play.finish(saved);
    root.focus({preventScroll:true});
  }
  $("save").onclick=async()=>{
    const room=current;
    if(saving||!room?.play.draft||room.play.error||!owner())return;
    saving=true;room.play.lock(true);$("save").disabled=true;
    const home=await saveLayout(room.play.draft);
    if(current!==room)return;
    saving=false;room.play.lock(false);$("save").disabled=false;
    if(!home){notify("저장하지 못했어요. 배치를 유지했으니 다시 시도해 주세요.");return;}
    editMode(false,home);notify("배치를 저장했어요.");
    room.next=0;
  };
  $("edit").onclick=()=>editMode(true);
  $("cancel").onclick=()=>editMode(false);
  for(const key of ["rotate","reset","undo"])$(key).onclick=()=>current.play.change(key);
  $("accept").onclick=()=>{if(invite)void open({type:"accept",token:invite.token});};
  $("decline").onclick=()=>{
    if(invite)void post({type:"decline",token:invite.token}).catch(()=>{});
    invite=null;ask.hidden=true;
  };
  $("party").onclick=()=>{
    if(!current||!owner())return;
    current.party=!current.partyAt;current.next=0;void poll(current);
  };
  $("friends").onclick=()=>{
    $("list").hidden=!$("list").hidden;
    if(!$("list").hidden){current.play.clearMotion();resetPad();updateFriends();}
  };
  $("list-close").onclick=()=>{$("list").hidden=true;};
  $("exit").onclick=leave;
  $("view").onclick=()=>current.play.switchView();
  $("cook").onclick=()=>{
    const opt=current?.play?.cook(clock());
    if(!opt?.action||current.meal)return;
    current.meal={action:opt.action,began:opt.began};current.next=0;
    void poll(current);
  };
  $("context").onclick=()=>current.play.action()==="exit"?leave():current.play.sit();
  $("talk").onsubmit=e=>{
    e.preventDefault();
    const text=input.value.trim();
    if(text&&current){current.chat={id:token(),text};input.value="";void poll(current);}
    root.focus({preventScroll:true});
  };
  input.onfocus=()=>{current?.play?.clearMotion();resetPad();};
  function pad(e){
    if(e.pointerId!==padId)return;
    const rect=$("pad").getBoundingClientRect(),x=e.clientX-rect.left-rect.width/2,z=e.clientY-rect.top-rect.height/2;
    const length=Math.max(1,Math.hypot(x,z)/36);
    $("pad").firstElementChild.style.transform="translate("+x/length+"px,"+z/length+"px)";
    current.play.stick(x/length/36,z/length/36);
  }
  $("pad").onpointerdown=e=>{
    if(padId!=null)return;
    input.blur();padId=e.pointerId;$("pad").setPointerCapture(padId);pad(e);
  };
  $("pad").onpointermove=pad;$("pad").onlostpointercapture=resetPad;
  window.addEventListener("blur",()=>{current?.play?.clearMotion();resetPad();});
  function key(e){
    if(!current&&!joining)return;
    e.stopImmediatePropagation();
    const play=current?.play;
    if(!play)return;
    if(e.type==="keyup"){play.keys.delete(e.code);return;}
    if(e.target===input){
      if(e.key==="Escape")root.focus({preventScroll:true});
      return;
    }
    if(e.metaKey||e.altKey||e.ctrlKey||e.key==="Tab")return;
    if(e.key==="Enter"&&e.target.closest?.("button"))return;
    e.preventDefault();
    if(e.key==="Escape"){
      if(!e.repeat){if(play.draft)editMode(false);else if(!$("list").hidden)$("list").hidden=true;else leave();}
    }else if(play.draft){
      const arrow={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,-.1],ArrowDown:[0,.1]}[e.code];
      if(arrow)play.change(arrow);
      if(!e.repeat&&e.code==="KeyR")play.change("rotate");
    }else if(e.key==="Enter")input.focus();
    else if(!e.repeat&&e.code==="KeyG")$("cook").click();
    else if(!e.repeat&&e.code==="KeyF")$("context").click();
    else if(!e.repeat&&e.code==="KeyV")play.switchView();
    else play.keys.add(e.code);
  }
  for(const type of ["keydown","keyup"])window.addEventListener(type,key,true);
  return {enter:secret=>open({type:"enter",secret,city}),outside,reset:()=>finish(),
    get active(){return !!current||joining;},
    frame(now,time,dt){
      if(invite&&time>invite.expires){ask.hidden=true;invite=null;}
      if(!current?.play)return;
      if(now>deadline)$("message").hidden=true;
      context();current.play.render(now,time,dt);
    }};
}
