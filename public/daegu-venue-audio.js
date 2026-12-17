// Short original instrumental loops. Schedules use the room clock rather than
// frame counts, so a late visitor can hear the same bar as the performer.
import {pulseFloor} from "./daegu-venue.js";
export const tracks=[
  {title:"신천의 자전거",tempo:112,root:62,bass:[0,5,9,7],riff:[0,4,7,9,7,4,2,-1,4,7,12,14,12,-1,11,9]},
  {title:"네온 골목",tempo:128,root:60,bass:[9,5,0,7],riff:[9,-1,12,16,12,9,5,7,4,-1,7,12,11,7,2,4]},
  {title:"별이 잠든 호수",tempo:88,root:63,bass:[0,9,5,7],riff:[7,9,7,4,0,-1,4,7,9,12,-1,9,7,4,2,-1]}
];
const pulseTracks=[
  {title:"한밤의 궤도",tempo:128,root:58,bass:[0,7,3,5],riff:[12,-1,15,12,19,-1,10,15,12,7,-1,15,19,17,15,10]},
  {title:"동성로 드라이브",tempo:120,root:60,bass:[5,0,8,3],riff:[5,12,15,-1,10,12,15,17,8,-1,12,10,3,10,15,-1]},
  {title:"첫차가 오기 전에",tempo:136,root:57,bass:[0,5,8,7],riff:[0,12,-1,19,17,12,15,17,12,-1,8,15,14,12,10,7]}
];
export const venueTracks=n=>n===pulseFloor?pulseTracks:tracks;
// The house set is calculated locally from the room clock. No synthetic
// player events are sent and an actual DJ takes precedence immediately.
export function houseMix(clock){
  const slot=Math.floor(clock/30000),at=slot*30000;
  return {event:{mode:"dj",track:slot%pulseTracks.length,at},age:clock-at,house:true};
}
// Each line spans two bars, with a one-bar count-in.
const verses=[
  ["햇살이 핸들 위에","강물은 발끝 아래","페달을 한 번 더","저 다리를 지나","두 바퀴 자국 따라","오늘을 그리자","신천을 따라서"],
  ["백 걸음을 걸어도","불빛은 더 가까이","간판 속의 별 하나","내 주머니에 쏙","동성로의 이 밤은","너와 나의 무대야","골목을 돌아 다시","손을 높이 흔들어"],
  ["호수에 별이 잠들면","발끝으로 걷자","물결 하나 깨우지 않고","네 곁을 걷다 보면","밤도 잠이 들겠지"]
];
export function lyricAt(index,age){
  const bar=age*tracks[index].tempo/240000;
  if(bar<1)return "하나   둘   셋   넷".split("   ").slice(0,1+Math.floor(bar*4)).join("   ");
  return verses[index][Math.floor((bar-1)/2)]??"♪";
}
export function makeStageAudio(){
  let ctx,bus,lastSong=null,lastBeat=-1;
  const rattles=new Map();
  function wake(){
    const Context=window.AudioContext??window.webkitAudioContext;
    if(!Context)return;
    if(!ctx){
      try{
        ctx=new Context();
        bus=ctx.createGain();bus.gain.value=0;bus.connect(ctx.destination);
      }catch{ctx=null;return;}
    }
    if(ctx.state==="suspended")ctx.resume().catch(()=>{});
  }
  function note(time,type,key,amp,length,sweep){
    const voice=ctx.createOscillator(),gain=ctx.createGain();
    voice.type=type;
    voice.frequency.setValueAtTime(440*2**((key-69)/12),time);
    if(sweep)voice.frequency.exponentialRampToValueAtTime(sweep,time+.08);
    gain.gain.setValueAtTime(.0001,time);
    gain.gain.exponentialRampToValueAtTime(amp,time+.012);
    gain.gain.exponentialRampToValueAtTime(.0001,time+length);
    voice.connect(gain);gain.connect(bus);voice.start(time);voice.stop(time+length+.012);
  }
  function tick(performers,n,clock,volume){
    if(!ctx||ctx.state==="closed")return;
    if(!volume||document.hidden){bus.gain.setTargetAtTime(0,ctx.currentTime,.024);return;}
    const song=performers.find(p=>p.event.mode!=="tambourine");
    const level=n===2?.65:.52;
    bus.gain.setTargetAtTime((performers.length?level:0)*volume,ctx.currentTime,.05);
    for(const {actor,event,age} of performers){
      if(event.mode!=="tambourine"||age>1200||rattles.get(actor.id)===event.at)continue;
      rattles.set(actor.id,event.at);
      if(rattles.size>24)rattles.delete(rattles.keys().next().value);
      for(let j=0;j<4;j++){
        if(j*.28<age*.001-.10)continue;
        const t=ctx.currentTime+Math.max(0,j*.28-age*.001);
        for(let i=0;i<3;i++)note(t+i*.012,"triangle",98+i*4,.037,.13);
      }
    }
    if(!song){lastSong=null;return;}
    const {track,at}=song.event,t=venueTracks(n)[track],beat=30000/t.tempo;
    const now=(clock-at)/beat,key=n+"/"+at+"/"+track;
    if(lastSong!==key){lastSong=key;lastBeat=Math.ceil(now-.2)-1;}
    const start=Math.max(lastBeat+1,Math.ceil(now-.2));
    for(let i=start;i<=now+180/beat;i++){
      const when=ctx.currentTime+Math.max(.01,(i-now)*beat/1000),tone=t.riff[i%16];
      if(i%2===0){
        note(when,"sine",45,.16,.23,39);
        note(when,"triangle",t.root-24+t.bass[(i>>2)%4],.114,.42);
      }
      if(n===pulseFloor){
        if(i%2)note(when,"triangle",t.root-12+t.bass[(i>>2)%4],.085,.142);
        if(i%2)note(when,"square",105,.009,.068,1474);
        if(tone>=0){
          note(when,"triangle",t.root+tone,.106,.201);
          note(when+beat*.00075,"sine",t.root+tone+12,.026,.185);
        }
      }else if(tone>=0)note(when,n===3?"triangle":"sine",t.root+tone,.10,beat*.00185);
      if(i%4===2)note(when,"triangle",88,.032,.07,508);
      lastBeat=i;
    }
  }
  function mute(){if(ctx)bus.gain.setTargetAtTime(0,ctx.currentTime,.025);}
  document.addEventListener("visibilitychange",mute);
  return {wake,tick,mute,dispose(){
    document.removeEventListener("visibilitychange",mute);if(ctx)ctx.close().catch(()=>{});ctx=null;
  }};
}
