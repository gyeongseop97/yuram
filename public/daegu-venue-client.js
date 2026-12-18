import {localDaegu} from "./region-coordinates.js";
import {levels,venueLocal,venueActions,venuePosition,booth,stagePerformers} from "./daegu-venue.js";
import {venueTracks,houseMix,lyricAt,makeStageAudio} from "./daegu-venue-audio.js";
import {pulseFloor,pulseArrival,pulseStreet} from "./daegu-venue.js";

const actionLabels={enter:"반짝상가 입장",exit:"동성로로",lift:"엘리베이터",up:"위층으로",down:"아래층으로",
  pulseEnter:"펄스 클럽 입장",pulseExit:"나가기",
  photo:"네컷사진",closet:"내 옷장",sing:"노래 고르기",tambourine:"탬버린",dj:"음악 고르기",dance:"춤추기",lookout:"야경 사진"};
function element(tag,cls,label){
  const node=document.createElement(tag);
  node.className=cls;if(label)node.textContent=label;
  return node;
}
function action(label,run,cls="dv-action"){
  const button=element("button",cls,label);button.type="button";button.onclick=run;return button;
}
export function createVenueClient({me,movePlayerTo,toast,focusGame,resetInput,gameTime,session,world,lastScene,
  savePhoto,wakeSync,soundEnabled=()=>true,openWardrobe,gesture}){
  if(!document.getElementById("daegu-venue-style")){
    const style=element("link","");style.id="daegu-venue-style";style.rel="stylesheet";
    style.href=new URL("./daegu-venue.css",import.meta.url).href;document.head.append(style);
  }
  const audio=makeStageAudio();
  let doorstep=null;
  const dialog=element("dialog","dv-dialog"),badge=element("div","dv-badge"),panel=document.getElementById("context-actions");
  dialog.setAttribute("aria-labelledby","daegu-venue-title");
  badge.hidden=true;badge.role="status";
  document.body.append(dialog);
  (document.querySelector(".scene-wrap")??document.body).append(badge);
  const close=()=>{if(dialog.open)dialog.close();focusGame();};
  const visit=(n,x,z,h=0)=>{
    close();movePlayerTo(venuePosition(n,x,z,h),(levels[n].separate?"":"반짝상가 ")+levels[n].title);
  };
  const local=()=>venueLocal(localDaegu(me));
  function sheet(title,description,tag="동성로 · 반짝상가"){
    resetInput();
    const head=element("header","dv-head"),name=element("h2","",title),list=element("div","dv-list");
    name.id="daegu-venue-title";
    const x=action("×",close,"dv-close");x.setAttribute("aria-label","닫기");
    head.append(element("span","dv-tag",tag),x);
    dialog.replaceChildren(head,name,element("p","dv-description",description),list);
    if(!dialog.open)dialog.showModal();
    return list;
  }
  function lift(n){
    const list=sheet("엘리베이터","이동할 층을 골라 주세요.");
    levels.forEach(({label,title,hue,separate},i)=>{
      if(separate)return;
      const b=action("",()=>visit(i,0,6.9));
      b.disabled=i===n;b.style.setProperty("--dv-tint",hue);
      b.append(element("strong","",label),element("span","",title),element("small","",i===n?"현재 층":"이동"));
      list.prepend(b);
    });
  }
  let recording=null,lastKey="",lastHear=0;
  const perform=kind=>{
    if(gesture)gesture(kind);
    else document.querySelector('[data-gesture="'+kind+'"]')?.click();
  };
  function music(mode){
    const now=gameTime(),n=local()?.n;
    const list=n===pulseFloor
      ?sheet("펄스 클럽","한 곡을 고르면 30초간 조명과 음악이 바뀌어요. 그 뒤에는 기본 믹스가 이어집니다.","동성로 클럽골목 · DJ")
      :sheet(mode==="sing"?"별밤 노래방":"리듬 클럽","30초 연주곡을 고르세요. 같은 층에 있는 친구와 함께 들을 수 있어요.");
    venueTracks(n).forEach(({title,tempo},track)=>{
      const play=action("",()=>{
        if(local()?.n!==n)return close();
        close();audio.wake();
        me.daeguShow={mode,track,at:gameTime()};wakeSync();perform(mode==="sing"?"wave":"dance");
        toast(soundEnabled()?title+" 재생 중":"소리 설정을 켜면 연주가 들려요.");
      });
      play.style.setProperty("--dv-tint",levels[track].hue);
      play.append(element("strong","","0"+(track+1)),element("span","",title),element("small","",tempo+" BPM"));
      list.append(play);
    });
    if(me.daeguShow?.mode===mode&&now-me.daeguShow.at<30000)
      list.append(action("내 연주 멈추기",()=>{close();delete me.daeguShow;wakeSync();audio.mute();}));
  }
  function picture(n,x,z,h,tilt,fov,hero){
    const s=lastScene(),w=world();
    if(!w||!s||!s.me)throw Error("아직 화면을 준비 중이에요.");
    const pos=venuePosition(n,x,z);
    const opts={...s,clock:gameTime(),photoCamera:{...pos,height:h,pan:0,tilt,fov}};
    if(hero)opts.me={...opts.me,...hero};
    return w.capturePhoto(opts);
  }
  function lookout(){
    try{
      const point=local();
      const photo=picture(4,point.x,point.z,1.47,-3,61);
      void savePhoto(photo,{date:gameTime(),place:"반짝상가 루프톱 · 대구",mode:"solo"});
    }catch{toast("야경 사진을 저장할 수 없어요.");}
  }
  function photo(){
    const list=sheet("동성로 네컷","친구와 민트색 발판에 나란히 서세요. 시작하면 약 2초 간격으로 표정과 손짓을 바꿔 찍어요.");
    for(const [color,title] of [["#ecf9fb","민트 크림"],["#102749","미드나잇 블루"]]){
      const button=action("",()=>{
        close();
        const a=local();
        if(a?.n!==0)return;
        const guests=lastScene()?.peers??[];
        const neighbor=guests.map(actor=>venueLocal(localDaegu(actor))).find(p=>p?.n===0&&Math.hypot(p.x-booth.x,p.z-booth.z)<1.9);
        const dx=neighbor?(neighbor.x>booth.x?-.69:.69):0;
        visit(0,booth.x+dx,booth.z,180);
        recording={started:gameTime(),color,frames:[],dx,visit:session()};
      });
      button.style.setProperty("--dv-tint",color);
      button.append(element("i","dv-dot"),element("span","",title),element("small","","촬영 시작"));list.append(button);
    }
  }
  async function finishPhoto(take){
    const canvas=element("canvas","dv-sheet");
    canvas.width=1050;canvas.height=1160;
    const ctx=canvas.getContext("2d");
    ctx.fillStyle=take.color;ctx.fillRect(0,0,1050,1160);
    const light=take.color==="#ecf9fb";
    ctx.fillStyle=light?"#19536c":"#b5f1ea";ctx.font="800 45px sans-serif";
    ctx.fillText("유람   /   동성로 네컷",27,81);
    ctx.textAlign="right";ctx.font="700 28px sans-serif";
    ctx.fillText(new Date(take.started).toLocaleDateString("ko-KR",{timeZone:"Asia/Seoul"}),1020,79);
    for(let i=0;i<4;i++){
      const frame=new Image();frame.src=take.frames[i];await frame.decode();
      const size=Math.min(frame.width,frame.height);
      ctx.drawImage(frame,(frame.width-size)/2,(frame.height-size)/2,size,size,27+i%2*505,119+Math.floor(i/2)*505,491,491);
    }
    if(take.visit!==session())return;
    const image=canvas.toDataURL("image/jpeg",.95);
    const list=sheet("오늘의 네컷","앨범에 저장한 사진은 나중에 파일로도 받을 수 있어요.");
    list.append(canvas,action("앨범에 저장",()=>{close();void savePhoto(image,{date:take.started,place:"대구 · 동성로 네컷"});}));
  }
  function expose(now,a){
    const take=recording;
    if(take.visit!==session()||a?.n!==0||Math.hypot(a.x-booth.x,a.z-booth.z)>1.95){
      toast("발판을 벗어나 촬영을 취소했어요.");recording=null;return;
    }
    const i=take.frames.length,wait=take.started+2000*(i+1)-now;
    showBadge("네컷사진   "+(i+1)+" / 4      "+Math.max(1,Math.ceil(wait/1000)));
    const pose=["wave","peace","heart","cheer"][i];
    if(wait<1130&&take.pose!==i){
      perform(pose);take.pose=i;
    }
    if(wait>0)return;
    try{
      const canvas=world().shopRenderer.domElement,ratio=Math.min(1,canvas.width/canvas.height);
      const fov=Math.atan(.43/Math.max(.38,ratio))*360/Math.PI;
      const data=picture(0,booth.x,booth.z+2.72,1.03,5.9,fov,
        {heading:180,gesture:{kind:pose,at:now-995},wave:0,stepping:false});
      take.frames.push(data);
      if(take.frames.length===4){
        recording=null;
        void finishPhoto(take).catch(()=>toast("사진을 합치지 못했어요. 다시 찍어 주세요."));
      }
    }catch{recording=null;toast("촬영 중 문제가 생겼어요. 다시 시도해 주세요.");}
  }
  function trigger(id){
    if(!venueActions(localDaegu(me)).includes(id))return;
    const n=local()?.n;
    if(id==="pulseEnter"){
      doorstep=localDaegu(me);
      if(soundEnabled())audio.wake();
      visit(pulseFloor,pulseArrival.x,pulseArrival.z,pulseArrival.heading);
      toast("입구 옆 바에서 음료를 주문하고 무대 앞에서 DJ에게 곡을 신청해 보세요.");
      return;
    }
    if(id==="pulseExit"){
      audio.mute();badge.hidden=true;delete me.daeguShow;
      movePlayerTo(pulseStreet(doorstep),"동성로 클럽골목");
      doorstep=null;wakeSync();return;
    }
    if(id==="enter")return visit(0,-8.2,0,90);
    if(id==="exit")return movePlayerTo(venuePosition(0,-13,0,270),"동성로");
    if(id==="up")return visit(n+1,8.46,-7.62,265);
    if(id==="down")return visit(n-1,8.55,-2.27,180);
    if(id==="lift")return lift(n);
    if(id==="photo")return photo();
    if(id==="lookout")return lookout();
    if(id==="sing"||id==="dj")return music(id);
    if(id==="dance"){audio.wake();perform("dance");return;}
    if(id==="tambourine"){
      const at=gameTime();
      audio.wake();
      if(me.daeguShow?.mode==="sing"&&at-me.daeguShow.at<30000)me.daeguShow={...me.daeguShow,shake:at};
      else me.daeguShow={mode:"tambourine",at,track:0};
      wakeSync();perform("clap");return;
    }
    if(id==="closet")return openWardrobe?.();
  }
  const buttons=Object.entries(actionLabels).map(([id,label])=>{
    const button=action(label,()=>{trigger(id);if(!document.querySelector("dialog[open]"))focusGame();},"primary activity-button");
    button.id="daegu-venue-"+id;button.hidden=true;panel.append(button);
    return {button,id};
  });
  function showBadge(value){
    badge.hidden=false;if(badge.textContent!==value)badge.textContent=value;
  }
  function update(eligible=true){
    const a=local(),n=a?.n??-1,now=gameTime();
    const options=eligible&&!recording?venueActions(localDaegu(me)):[];
    const key=options.join();
    if(lastKey!==key){
      lastKey=key;
      for(const {button,id} of buttons)button.hidden=!options.includes(id)||id==="closet"&&!openWardrobe;
    }
    if(recording){expose(now,a);return;}
    if(n===2||n===3||n===pulseFloor){
      const stage=lastScene(),here=stage?stagePerformers({...stage,clock:now},n):[];
      if((n===pulseFloor||n===3)&&!here.length)here.push(houseMix(now));
      const song=here.find(p=>p.event.mode!=="tambourine");
      const roomSong=song&&!song.house&&venueTracks(n)[song.event.track];
      if(roomSong){
        const line=n===2?"\n"+lyricAt(song.event.track,song.age):"";
        showBadge("♫   "+roomSong.title+"   ·   "+Math.ceil((30000-song.age)/1000)+"초"+line);
      }
      else badge.hidden=true;
      if(here.length&&now-lastHear>750){lastHear=now;if(soundEnabled())audio.wake();}
      const volume=soundEnabled();
      audio.tick(here,n,now,typeof volume==="number"?Math.max(0,Math.min(1,volume/100)):Number(Boolean(volume)));
    }else if(lastHear||!badge.hidden){
      lastHear=0;badge.hidden=true;audio.mute();
    }
    if(me.daeguShow&&(now-me.daeguShow.at>30500||(me.daeguShow.mode==="dj"?n!==3&&n!==pulseFloor:n!==2))){
      delete me.daeguShow;wakeSync();
    }
  }
  return {update,dispose(){
    recording=null;audio.dispose();dialog.close();dialog.remove();badge.remove();
    for(const {button} of buttons)button.remove();
  }};
}
