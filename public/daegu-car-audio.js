// Original eight-bar miniature scores. Schedule from the existing game's
// audio clock so the master mute, volume and page visibility still apply.
const tracks=[
  {name:"강변 노을",tempo:88,chords:[[48,52,55,59],[43,47,50,57],[45,48,52,55],[41,45,48,52]],
    line:[64,0,62,64,67,0,71,69,67,0,62,0,59,0,62,67,69,0,72,76,0,72,69,67,64,0,60,62,64,0,0,0]},
  {name:"심야 순환선",tempo:126,chords:[[42,49,52],[45,52,56],[40,47,54],[47,54,57]],
    line:[66,0,69,0,73,76,0,73,69,0,76,0,68,69,0,73,64,0,68,71,0,76,71,0,66,0,71,0,69,66,64,0]},
  {name:"동성로 산책",tempo:103,chords:[[50,54,57,61],[47,50,54,57],[40,43,47,50],[45,49,52,55]],
    line:[69,73,0,74,0,73,69,66,71,0,0,74,73,0,69,66,67,0,71,0,74,0,78,74,73,0,69,71,0,69,0,0]}
];
export const stationTitles=tracks.map(t=>t.name);
const hz=n=>440*2**((n-69)/12);
function note(out,start,freq,peak,duration,type="sine",end=freq){
  const c=out.context,src=c.createOscillator(),level=c.createGain();
  src.type=type;src.frequency.setValueAtTime(freq,start);
  if(end!==freq)src.frequency.exponentialRampToValueAtTime(end,start+duration*.64);
  level.gain.setValueAtTime(0,start);level.gain.linearRampToValueAtTime(peak,start+.012);
  level.gain.exponentialRampToValueAtTime(.0001,start+duration);
  src.connect(level);level.connect(out);src.onended=()=>{src.disconnect();level.disconnect();};
  src.start(start);src.stop(start+duration+.02);
}
export function playHorn(sound,proximity=1){
  const out=sound?.output;
  if(!out)return;
  const start=out.context.currentTime;
  for(const f of [404,503]){
    note(out,start,f,.16*proximity,.55,"sawtooth",f*.986);
    note(out,start+.012,f*1.99,.038*proximity,.4,"triangle");
  }
}
export function makeRadio(sound){
  let station=0,beat=0,next=0,bus;
  function stop(){
    if(bus){
      const old=bus;
      old.gain.setTargetAtTime(0,old.context.currentTime,.014);
      setTimeout(()=>old.disconnect(),150);bus=null;
    }
    station=0;
  }
  function tick(index){
    const out=sound?.output,score=tracks[index-1];
    if(!out||!score){if(bus)stop();return;}
    const ctx=out.context,now=ctx.currentTime;
    if(index!==station){
      stop();station=index;beat=0;next=now+.03;
      bus=ctx.createGain();bus.gain.value=.64;bus.connect(out);
    }
    const step=30/score.tempo;
    if(next<now-.045)next=now+.02;
    while(next<=now+.24){
      const part=beat%8,chord=score.chords[Math.floor(beat/8)%4];
      if(part===0||part===4){
        note(bus,next,129,.13,.206,"sine",41);
        note(bus,next,hz(chord[0]-12),.155,step*3.7,"triangle");
      }
      if(part===1||part===5)
        for(const key of chord.slice(1))note(bus,next,hz(key),.051,step*4.2);
      if(beat%2)note(bus,next,4047,.019,.062,"triangle",1922);
      const n=score.line[beat%32];
      if(n)note(bus,next,hz(n+(beat>=32&&part===7?12:0)),.084,step*2.5,index===2?"triangle":"sine");
      beat=(beat+1)%64;next+=step;
    }
  }
  return {tick,stop};
}
