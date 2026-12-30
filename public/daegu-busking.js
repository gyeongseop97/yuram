import {cityHours} from "./city-hours.js";
import {buildings,daeguWalkable} from "./daegu-layout.js";
import {lowerGrade} from "./daegu-grade.js";
import {daeguPoint,localDaegu} from "./region-coordinates.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {riverAudience,riverDistance,riverMic,riverStage,songLength,tipValues} from "./river-busking.js";

// Use concert()'s local frame. The deck lives inside a solid building
// footprint, so enter and leave only from the open street side.
const stage=buildings.find(b=>b.kind==="mural"&&b.panel===-1);
const c=Math.cos(stage.yaw),s=Math.sin(stage.yaw);
const at=(x,z)=>daeguPoint({x:stage.x+c*x+s*z,z:stage.z-s*x+c*z});
const heading=Math.atan2(-s,c)*180/Math.PI;
export const buskingSpot={...at(.32,4.5),heading,name:"김광석길 야외공연장"};
const mic=at(.39,.32),floor=lowerGrade(stage.x,stage.z)+.526;
const street={name:"김광석길",heading,mic,floor,spot:buskingSpot};
const river={name:"강정보",heading:0,mic:riverMic,floor:surfaceAt(riverStage.x,riverStage.z)+.24,spot:riverAudience};
import {stage as square} from "./daegu-sites.js";
export const squareAct={name:"동성로 아트스퀘어",mic:daeguPoint(square),floor:surfaceAt(square.x,square.z),
  heading:-square.yaw*180/Math.PI,spot:daeguPoint({x:square.x+1.8,z:square.z+4.2})};
export function squareShow(clock){
  const age=clock%(songLength+(cityHours(clock).market?550:3500));
  return age<songLength?{kind:"busking",start:clock-age,h:squareAct.floor}:null;
}
const hearing=32,beat=300,duration=songLength;

// An original ten-bar fingerpicked phrase. Indices run from bass to treble.
// The stage animation and every listener use the same server-clock offset.
const chords=[
  [45,52,57,61,64,71],[44,52,56,59,64,68],[42,49,57,61,64,69],
  [38,45,54,57,61,64],[47,54,57,62,64,69],[40,47,56,59,62,66]
];
const bars=[0,1,2,3,4,5,2,3,5,0];
const picking=[[0,2,4,3,1,5,4,2],[0,3,5,4,2,3,4,1],[0,4,3,2,1,3,5,4]];
export function guitarMotion(ride,clock){
  const elapsed=Math.max(0,clock-ride.start),count=Math.floor(elapsed/beat);
  const accent=clock-(ride.strum??-Infinity);
  return {chord:bars[Math.min(9,count>>3)],phase:elapsed/beat,
    strike:accent>=0&&accent<360?Math.sin(accent*Math.PI/180):0};
}

// A short, damped travelling wave per pitch. The small fractional delay
// keeps the strings in tune. Buffers are shared across performances.
const buffers=new Map();
function pluck(ctx,note){
  if(buffers.has(note))return buffers.get(note);
  const rate=22050,length=rate*1.6,buffer=ctx.createBuffer(1,length,rate);
  const wave=buffer.getChannelData(0),period=rate/(440*2**((note-69)/12));
  const n=Math.floor(period-.5),fraction=period-.5-n;
  let rand=note*191,noise=0;
  for(let i=0;i<n;i++){
    rand=Math.imul(rand,1664525)+1013904223|0;
    noise=noise*.61+rand/2147483648*.39;
    wave[i]=.49*Math.sin(i*2*Math.PI/n)+.21*Math.sin(i*4*Math.PI/n)+.48*noise;
  }
  const decay=Math.exp(-3*period/rate);
  for(let i=n;i<length;i++){
    const j=i-n;
    wave[i]=decay*.5*((1-fraction)*wave[j]+(j?wave[j-1]:0)+(j>1?fraction*wave[j-2]:0));
  }
  for(let i=0;i<64;i++){wave[i]*=i/64;wave[length-1-i]*=i/64;}
  buffers.set(note,buffer);
  return buffer;
}

function guitarSound(sound){
  let start,next,lastStrum;
  const voices=new Set();
  function stop(){
    if(start==null)return;
    for(const v of voices){v.stop();v.disconnect();}
    voices.clear();start=null;
  }
  function play(ride,clock,volume,pan){
    const output=sound.output;
    if(!output||!volume||!ride){stop();return;}
    const ctx=output.context,ms=clock-ride.start;
    if(ms<0||ms>=duration){stop();return;}
    if(start!==ride.start){stop();start=ride.start;next=0;lastStrum=0;}
    const now=ctx.currentTime;
    function note(key,delay,gain){
      const source=ctx.createBufferSource(),amp=ctx.createGain(),lr=ctx.createStereoPanner?.();
      source.buffer=pluck(ctx,key);amp.gain.value=gain*volume;
      source.connect(amp);
      if(lr){lr.pan.value=pan;amp.connect(lr);lr.connect(output);}else amp.connect(output);
      source.onended=()=>{voices.delete(source);source.disconnect();amp.disconnect();lr?.disconnect();};
      voices.add(source);source.start(now+Math.max(.002,delay));
    }
    // Schedule short windows only. A late packet never replays earlier bars.
    next=Math.max(next,Math.ceil((ms-80)/beat));
    while(next<80&&next*beat<ms+110){
      const i=next++,bar=i>>3,step=i%8,chord=chords[bars[bar]],delay=(i*beat-ms)/1000;
      if(bar===9&&step>4)break;
      if(step===0||bar===9&&step===4){
        for(const j of [0,2,3,4,5])note(chord[j],delay+j*.014,j===0?.124:.062);
      }else note(chord[picking[bar%3][step]],delay,step%2?.083:.107);
    }
    if(ride.strum>lastStrum&&clock>=ride.strum){
      lastStrum=ride.strum;
      if(clock-lastStrum<420){
        const chord=chords[bars[Math.floor((lastStrum-start)/(8*beat))]];
        if(chord)for(let i=0;i<6;i++)note(chord[i],i*.012,.093);
      }
    }
  }
  return {play,stop};
}

export function createBusking({me,people,sound,stereoPosition,viewYaw,look,eyes,gameTime,resetInput,focusGame,wakeSync,toast,session,economy}){
  const button=document.getElementById("daegu-busk"),end=document.getElementById("daegu-busk-end");
  const music=guitarSound(sound);
  let entry=null,free=false;
  const venue=()=>entry?.venue??(riverDistance(me)<hearing?river:Math.hypot(me.x-squareAct.mic.x,me.y-squareAct.mic.y)<hearing?squareAct:street);
  const gap=p=>Math.hypot(p.x-venue().mic.x,p.y-venue().mic.y);
  const tip=economy&&document.body?document.createElement("button"):null;
  if(tip){
    tip.hidden=true;tip.className="primary activity-button";tip.type="button";tip.id="daegu-busk-tip";
    tip.textContent=tip.dataset.label="연주 후원";
    button.after(tip);
    tip.onclick=()=>{
      const other=performer(gameTime());
      if(!other||entry||tip.hidden)return;
      const dialog=document.createElement("dialog"),title=document.createElement("strong");
      dialog.id="river-tip";title.textContent=(other.nickname||"여행자")+" 님의 연주 후원";
      const start=other.avatar.daeguRide.start;
      dialog.append(title);
      for(const amount of [...tipValues,0]){
        const b=document.createElement("button");b.type="button";
        b.textContent=amount?amount.toLocaleString("ko-KR")+"원":"닫기";
        b.onclick=async()=>{
          dialog.close();
          if(amount)await economy.send({type:"buskTip",target:other.id,start,amount});
        };
        dialog.append(b);
      }
      dialog.onclose=()=>{dialog.remove();focusGame();};
      resetInput();document.body.append(dialog);dialog.showModal();
    };
  }
  const active=()=>!!entry;
  const valid=()=>me.daeguRide?.kind==="busking"&&me.daeguRide.start===entry?.start;
  function performer(clock){
    for(const player of people.values()){
      const {avatar,id}=player;
      const r=avatar?.daeguRide;
      if(r?.kind!=="busking"||clock-r.start>=duration||gap(avatar)>=1.5)continue;
      // If two clients step up simultaneously, keep the earlier performer.
      if(!entry||r.start<entry.start||r.start===entry.start&&id<session?.()?.id)return player;
    }
  }
  function nearby(){
    const {spot}=venue();
    return free&&!me.daeguRide&&!me.sport&&!me.groundSit&&!me.bus&&
      Math.hypot(me.x-spot.x,me.y-spot.y)<5&&daeguWalkable(localDaegu(me));
  }
  function sync(){resetInput();focusGame();wakeSync();}
  function cancel(){
    music.stop();
    if(tip)tip.hidden=true;
    if(!entry)return;
    if(valid())delete me.daeguRide;
    // A warp may already have replaced the pose or moved us elsewhere.
    if(!me.daeguRide&&gap(me)<1.5)Object.assign(me,entry.origin,{vx:0,vy:0,running:false});
    entry=null;button.hidden=end.hidden=true;
  }
  function finish(){
    if(!entry)return;
    const {venue,start}=entry;
    cancel();sync();
    if(venue===river&&economy)void economy.send({type:"read"}).then(ok=>{
      if(!ok)return;
      const income=economy.state()?.history.reduce((n,h)=>n+(h.label==="강정보 버스킹 후원금"&&h.at>=start?h.amount:0),0);
      if(income)toast("후원금 "+income.toLocaleString("ko-KR")+"원을 받았어요.");
    });
  }
  function strum(){
    if(!free||!entry||!valid())return;
    const r=me.daeguRide,t=gameTime();
    if(t-(r.strum??-Infinity)<235||t-r.start>=duration)return;
    r.strum=t;sound.wake();wakeSync();focusGame();
  }
  function update(available){
    free=available;
    if(entry&&!valid())cancel();
    button.hidden=!free||!entry&&(!nearby()||!!performer(gameTime()));
    if(tip)tip.hidden=!free||!!entry||riverDistance(me)>15||
      !(performer(gameTime())?.avatar.daeguRide.start>(economy.state()?.lastBuskTip??0));
    end.hidden=!free||!entry;
    const label=entry?"기타 치기":"기타 버스킹";
    if(!button.hidden&&button.dataset.label!==label)button.textContent=button.dataset.label=label;
  }
  button.onclick=()=>{
    if(button.hidden)return;
    if(entry){strum();return;}
    if(!nearby())return;
    const start=gameTime();
    if(performer(start)){toast("지금은 다른 여행자가 연주 중이에요.");return;}
    entry={start,venue:venue(),origin:{x:me.x,y:me.y,heading:me.heading}};
    const {mic,floor,heading}=entry.venue;
    Object.assign(me,mic,{heading:heading+180,vx:0,vy:0,running:false,blocked:false,gesture:null,
      wave:0,kick:0,daeguRide:{kind:"busking",start,h:floor}});
    if(eyes?.())look(me.heading,14);else look(heading+11,5);
    sound.wake();sync();update(true);
    if(entry.venue===river&&economy)void economy.send({type:"buskOpen",start});
    toast("기타 치기를 누르면 반주에 맞춰 코드를 울릴 수 있어요.");
  };
  end.onclick=()=>{if(!end.hidden)finish();};
  function tick(clock){
    if(!entry)return false;
    if(!valid()||gap(me)>1.5){cancel();return false;}
    if(performer(clock)){
      finish();toast("다른 여행자가 먼저 연주를 시작했어요.");return false;
    }
    if(clock-entry.start>=duration){
      const title=entry.venue.name;
      finish();toast(title+"에서 한 곡을 연주했어요.");return false;
    }
    return true;
  }
  function listen(clock){
    if(sound.enabled===false||document.hidden||gap(me)>=hearing){
      music.stop();return;
    }
    const ride=entry&&valid()?me.daeguRide:performer(clock)?.avatar.daeguRide??(venue()===squareAct?squareShow(clock):null);
    if(!ride){music.stop();return;}
    music.play(ride,clock,(1-gap(me)/hearing)**1.65,entry?0:stereoPosition(venue().mic,me,viewYaw()));
  }
  function title(){
    if(!entry)return null;
    return entry.venue.name+" 버스킹 · "+Math.max(0,Math.ceil((duration+entry.start-gameTime())/1000))+"초";
  }
  return {update,tick,listen,active,cancel,title,space:strum};
}
