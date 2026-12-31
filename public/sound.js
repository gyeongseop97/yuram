import {carSpec,gearFor,engineRpm,localGear,localCabin,cabinExposure} from "./daegu-car.js";
import {PLAZA_SHOW_BEAT_MS,PLAZA_SHOW_BEATS,PLAZA_SHOW_DURATION_MS,PLAZA_SHOW_HEARING_METRES,plazaShowNotes} from "./plaza-show.js";

import {makeRideAudio} from "./gyeongju-world-audio.js";
import {FOLEY_RATE,busCues,busLoad,busVoice,foleyLevels,foleyStages,foleyTake,foleyTakes,stepTake} from "./sound-foley.js";
let gameSound;
const pianoSamples=["A0","Ds1","A1","Ds2","A2","Ds3","A3","Ds4","A4","Ds5","A5","Ds6","A6","Ds7","A7","C8"];
export function getGameSound(){return gameSound??=makeSound();}
// Recordings and procedural ambience share the user's sound control and master volume.
export function makeSound(){
  let context=null,master=null,noise=null,engine=null,engineStop=null,show=null,rainfall=null,rainStop=null,brook=null,brookStop=null;
  function read(key){try{return globalThis.localStorage?.getItem(key);}catch{return null;}}
  function save(key,value){try{globalThis.localStorage?.setItem(key,value);}catch{/* Keep session settings in private mode. */}}
  let enabled=read("jeongdong-sound")!=="off";
  const saved=Number(read("jeongdong-volume"));
  let level=saved>0&&saved<=100?Math.round(saved):55;
  const syncOutput=()=>{
    if(!master)return;
    const now=context.currentTime,value=enabled&&!document.hidden?level/100:0;
    master.gain.cancelScheduledValues(now);
    if(value===0)master.gain.setValueAtTime(0,now);
    else master.gain.setTargetAtTime(value,now,.012);
  };
  globalThis.document?.addEventListener("visibilitychange",syncOutput);
  const fraction=value=>Math.max(0,Math.min(1,Number.isFinite(value)?value:0));
  const recordings=new Map();
  async function loadRecording(ctx,name,extension="mp3"){
    try{
      const response=await fetch(new URL("./audio/"+name+"."+extension,import.meta.url));
      if(response.ok)recordings.set(name,await ctx.decodeAudioData(await response.arrayBuffer()));
    }catch{/* The synthesized cue stays available when offline. */}
  }
  // Keep all directional cues behind the same volume and mute controls.
  function locate(ctx,output,pan=0){
    if(!Number.isFinite(pan)||!ctx.createStereoPanner){output.connect(master);return null;}
    const stereo=ctx.createStereoPanner();
    stereo.pan.value=Math.max(-1,Math.min(1,pan));
    output.connect(stereo);stereo.connect(master);
    return stereo;
  }
  function recorded(name,gain,rate=1,delay=0,pan=null){
    const ctx=playing(),buffer=recordings.get(name);
    if(!ctx||!buffer)return false;
    const voice=ctx.createBufferSource(),volume=ctx.createGain();
    voice.buffer=buffer;voice.playbackRate.value=rate;volume.gain.value=gain;
    voice.connect(volume);const stereo=locate(ctx,volume,pan);
    voice.onended=()=>{voice.disconnect();volume.disconnect();stereo?.disconnect();};
    voice.start(ctx.currentTime+delay);return true;
  }
  // Footsteps, the bus and other foley are baked from sound-foley.js the first time each is
  // wanted, a few milliseconds at a time so that a long bake never holds up a frame.
  const baking=[],lastTake={},busTrack={};
  let bakeTimer=null,bakedAt=-Infinity;
  function bakeSome(){
    bakeTimer=null;
    const started=performance.now();
    while(baking.length){
      const job=baking[0];
      let buffer;
      // A sound that cannot be baked, or a buffer the browser refuses, is left silent
      // rather than tried again.
      try{
        const stage=job.stages.next();
        if(stage.done){buffer=context.createBuffer(1,stage.value.length,FOLEY_RATE);buffer.getChannelData(0).set(stage.value);}
      }catch{buffer=null;}
      if(buffer!==undefined){
        baking.shift();recordings.set(job.name,buffer);
        for(const use of job.uses)use();
      }
      if(performance.now()-started>5)break;
    }
    bakedAt=performance.now();
    if(baking.length)bakeTimer=setTimeout(bakeSome,0);
  }
  // `use` runs once the sound is ready, which is at once when it has been baked before.
  function bake(name,use){
    if(recordings.has(name)){use?.();return;}
    let job=baking.find(found=>found.name===name);
    if(!job){
      job={name,stages:foleyStages(name),uses:[]};
      // A sound wanted now goes ahead of the loops baking in the background, in the order asked.
      const behind=use?baking.findIndex(found=>!found.uses.length):-1;
      baking.splice(behind<0?baking.length:behind,0,job);
    }
    if(use)job.uses.push(use);
    if(bakeTimer!==null)return;
    if(performance.now()-bakedAt<8)bakeTimer=setTimeout(bakeSome,0);
    else bakeSome();
  }
  function foley(name,gain,rate=1,delay=0,pan=null){
    const ctx=playing();
    if(!ctx||!(gain>0))return;
    const asked=ctx.currentTime;
    // A sound still baking keeps its place in time, and is dropped if it would come a quarter
    // of a second late or more.
    bake(name,()=>{
      const wait=asked+delay-context.currentTime;
      if(wait>-.25)recorded(name,gain,rate,Math.max(0,wait),pan);
    });
  }
  function ready(){
    if(!enabled)return null;
    if(!context){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return null;
      try{context=new Audio();}catch{return null;}
      context.addEventListener?.("statechange",()=>{if(context.state!=="running")stopCar();});
      master=context.createGain();master.gain.value=document.hidden?0:level/100;master.connect(context.destination);
      for(const name of ["bird-1","bird-2","cat-short","cat-long","mallet","board"])void loadRecording(context,name);
      const length=Math.floor(context.sampleRate*.5);
      noise=context.createBuffer(1,length,context.sampleRate);
      const data=noise.getChannelData(0);
      for(let i=0;i<length;i++)data[i]=Math.random()*2-1;
    }
    if(context.state==="suspended"||context.state==="interrupted")context.resume().catch(()=>{});
    return context;
  }
  const playing=()=>enabled&&!document.hidden&&context?.state==="running"?context:null;
  const parkRide=makeRideAudio(()=>playing()?{ctx:context,master,noise}:null);
  globalThis.document?.addEventListener("visibilitychange",()=>{if(document.hidden){parkRide(null);stopCar();}});
  globalThis.addEventListener?.("pagehide",stopCar);
  function setEnabled(value){
    enabled=value;save("jeongdong-sound",enabled?"on":"off");syncOutput();
    if(enabled)ready();
    else{parkRide(null);stopCar();stopEngine();stopShow();stopRain();stopStream();}
  }

  let pianoLoading=false;
  function preparePiano(){
    const ctx=ready();
    if(!ctx||pianoLoading)return;
    pianoLoading=true;
    for(const name of pianoSamples)void loadRecording(ctx,"piano/"+name,"mp3");
  }

  function pianoNote(midi,velocity){
    const ctx=ready();
    if(!ctx)return;
    const time=ctx.currentTime,frequency=440*2**((midi-69)/12);
    const index=Math.min(pianoSamples.length-1,Math.round((midi-21)/6));
    const pitch=index===pianoSamples.length-1?108:21+index*6;
    const pianoBuffer=recordings.get("piano/"+pianoSamples[index]);
    if(pianoBuffer){
      const voice=ctx.createBufferSource(),damper=ctx.createGain();
      voice.buffer=pianoBuffer;
      voice.playbackRate.value=2**((midi-pitch)/12);
      damper.gain.value=.34*velocity;
      voice.connect(damper);damper.connect(master);
      let finished=false;
      voice.onended=()=>{finished=true;voice.disconnect();damper.disconnect();};
      voice.start(time);
      return ()=>{
        if(finished)return;
        const end=ctx.currentTime;
        damper.gain.setTargetAtTime(.0001,end,.04);
        voice.stop(end+.29);
      };
    }
    const mix=ctx.createGain(),damper=ctx.createGain(),partials=[];
    mix.connect(damper);damper.connect(master);
    mix.gain.value=.19*velocity;
    for(const [index,strength] of [.78,.24,.13,.078,.05,.027].entries()){
      const harmonic=index+1;
      const pitch=frequency*harmonic*Math.sqrt(1+.00013*harmonic*harmonic);
      if(pitch>=ctx.sampleRate*.48)break;
      const oscillator=ctx.createOscillator(),envelope=ctx.createGain();
      const decay=(.63+1.9*2**((48-midi)/42))/harmonic**.68;
      oscillator.frequency.value=pitch;
      envelope.gain.setValueAtTime(.0001,time);
      envelope.gain.exponentialRampToValueAtTime(strength,time+.005);
      envelope.gain.exponentialRampToValueAtTime(.0001,time+Math.min(11,decay*3.5));
      oscillator.connect(envelope);envelope.connect(mix);
      oscillator.start(time);oscillator.stop(time+11.1);
      partials.push(oscillator);
    }
    let remaining=partials.length;
    for(const oscillator of partials)oscillator.onended=()=>{
      if(--remaining===0){mix.disconnect();damper.disconnect();}
    };
    return ()=>{
      const end=ctx.currentTime;
      damper.gain.setTargetAtTime(.0001,end,.035);
      for(const oscillator of partials)oscillator.stop(Math.min(end+.27,time+11.1));
    };
  }

  // The bus: a diesel loop whose pitch follows the revs and a loop of tyre roar that grows
  // with speed, behind one filter for the distance or the cabin wall in between.
  function startEngine(ctx){
    const turning=recordings.get("bus/engine"),rolling=recordings.get("bus/road");
    if(!turning||!rolling){bake("bus/engine");bake("bus/road");return false;}
    const motor=ctx.createBufferSource(),tires=ctx.createBufferSource(),motorLevel=ctx.createGain(),tireLevel=ctx.createGain();
    const muffler=ctx.createBiquadFilter(),volume=ctx.createGain();
    motor.buffer=turning;tires.buffer=rolling;motor.loop=tires.loop=true;
    motorLevel.gain.value=.66;tireLevel.gain.value=0;
    muffler.type="lowpass";muffler.frequency.value=900;muffler.Q.value=-3;volume.gain.value=0;
    motor.connect(motorLevel);motorLevel.connect(muffler);tires.connect(tireLevel);tireLevel.connect(muffler);
    muffler.connect(volume);const stereo=locate(ctx,volume);
    const sources=[motor,tires];
    // Each loop starts somewhere else every time, so no two buses begin on the same beat.
    for(const source of sources)source.start(0,Math.random()*source.buffer.duration);
    engine={motor,tires,motorLevel,tireLevel,muffler,volume,sources,stereo,
      nodes:[...sources,motorLevel,tireLevel,muffler,volume],at:-Infinity};
    return true;
  }
  function stopEngine(){
    clearTimeout(engineStop);engineStop=null;
    if(!engine)return;
    for(const source of engine.sources)source.stop();
    for(const node of engine.nodes)node.disconnect();
    engine.stereo?.disconnect();
    engine=null;
  }
  function fadeEngine(){
    if(!engine||engineStop!==null)return;
    engine.volume.gain.setTargetAtTime(0,context.currentTime,.065);
    engineStop=setTimeout(stopEngine,320);
  }
  // `source` is {distance, moving, inside, speed (m/s), pan} and, for the brake and door
  // cues, {id, remaining (ms until it leaves its stop)}.
  function bus(source){
    const ctx=playing(),inside=Boolean(source?.inside),distance=source?.distance;
    const proximity=inside?1:fraction(1-distance/62)**1.75;
    if(!source||!ctx||proximity<.004){fadeEngine();return;}
    if(!engine&&!startEngine(ctx))return;
    if(engineStop!==null){clearTimeout(engineStop);engineStop=null;engine.at=-Infinity;}
    const now=ctx.currentTime;
    if(now-engine.at<.05)return;
    engine.at=now;
    const pan=inside?0:source.pan??0,moving=Boolean(source.moving),pace=Number(source.speed??8),speed=moving&&pace>0?pace:0;
    const voice=busVoice({speed,moving,inside,proximity,load:busLoad(busTrack,speed,moving,now)});
    engine.stereo?.pan.setTargetAtTime(pan,now,.10);
    engine.motor.playbackRate.setTargetAtTime(voice.rate,now,.14);
    engine.motorLevel.gain.setTargetAtTime(voice.engine,now,.12);
    engine.tires.playbackRate.setTargetAtTime(voice.roadRate,now,.2);
    engine.tireLevel.gain.setTargetAtTime(voice.road,now,.16);
    engine.muffler.frequency.setTargetAtTime(voice.cutoff,now,.19);
    engine.volume.gain.setTargetAtTime(voice.volume,now,.11);
    // The air brake as it halts, and the doors at a stop, come from the changes in what it is doing.
    for(const cue of busCues(busTrack,{id:source.id,moving,speed,remaining:source.remaining,proximity,inside},now))
      foley(cue.name,cue.gain,1,cue.delay,pan);
  }
  // The dominant harmonic follows the four-stroke firing frequency. loadAt sets full engine sound in m/s².
  // One oscillator and one noise source serve the cabin.
  const engines={
    trek:{turbo:true,loadAt:4.2,harmonics:[0,.58,.26,1,.35,.08,.51,.07,.12,.11]},
    shuttle:{electric:true,loadAt:3.5,harmonics:[0,1,.15,.08,.025]},
    rally:{turbo:true,loadAt:5.1,harmonics:[0,.51,.21,1,.19,.14,.54,.17,.06,.22]},
    apex:{loadAt:7.4,harmonics:[0,.21,.29,.13,.32,1,.19,.07,.09,.12,.41,.04,.08,.05,.04,.13]},
    bmw:{turbo:true,loadAt:5,harmonics:[0,.34,1,.21,.58,.17,.23,.11,.06]},
    g80:{turbo:true,loadAt:5,harmonics:[0,.25,.36,1,.15,.13,.45,.09,.05,.17]},
    suv:{harmonics:[0,.52,1,.23,.41,.14,.18,.05,.09]},
    sedan:{harmonics:[0,.27,1,.14,.49,.13,.21,.07,.11]},
    sport:{loadAt:6,harmonics:[0,.39,.25,1,.18,.23,.55,.11,.15,.31,.07,.06,.16]},
    box:{harmonics:[0,.66,1,.33,.6,.13,.31,.09,.16]},
    coupe:{loadAt:6,harmonics:[0,.31,.4,1,.17,.33,.46,.07,.21,.23,.1,.05,.08]},
    mini:{harmonics:[0,.47,1,.1,.27,.22,.39,.11,.16]},
    evy:{electric:true,loadAt:5.8,harmonics:[0,1,.23,.12,.07]},
    peak:{turbo:true,loadAt:6,harmonics:[0,.54,1,.22,.63,.15,.39,.12,.22]},
    wagon:{loadAt:5,harmonics:[0,.44,1,.25,.47,.1,.23]},
    retro:{loadAt:5,harmonics:[0,.65,1,.38,.71,.26,.52,.16,.26]},
    gt:{electric:true,loadAt:6,harmonics:[0,1,.32,.08,.12]},
    cross:{turbo:true,loadAt:5,harmonics:[0,.38,1,.14,.68,.12,.27,.05,.14]}
  };
  let cabin=null,cabinStop=null,passengerImpact=0;
  function stopCabin(){
    clearTimeout(cabinStop);cabinStop=null;
    if(!cabin)return;
    cabin.motor.stop();cabin.air.stop();
    for(const node of cabin.nodes)node.disconnect();
    cabin=null;
  }
  function stopCar(){stopCabin();stopSkid();}
  // A short wall reflection followed by a darker, longer return. Build the
  // two taps only on the first portal crossing. No impulse file or reverb bus
  // is needed while walking, riding a bike or driving in the open.
  function tunnelReturn(ctx,c,inside,opening){
    if(!inside&&!c.reflections||!ctx.createDelay)return;
    if(!c.reflections){
      const wall=ctx.createBiquadFilter(),early=ctx.createDelay(.1),late=ctx.createDelay(.1);
      const send=ctx.createGain(),returnGain=ctx.createGain(),second=ctx.createGain();
      wall.type="lowpass";wall.frequency.value=1980;wall.Q.value=.55;
      early.delayTime.value=.024;late.delayTime.value=.053;
      send.gain.value=0;returnGain.gain.value=.53;second.gain.value=.49;
      c.rev.connect(send);c.roll.connect(send);
      send.connect(wall).connect(early).connect(returnGain).connect(master);
      early.connect(late).connect(second).connect(returnGain);
      c.nodes.push(wall,early,late,send,returnGain,second);
      c.reflections=send;
    }
    const target=inside?.53+.34*opening:0;
    if(c.echoLevel===target)return;
    c.echoLevel=target;
    c.reflections.gain.setTargetAtTime(target,ctx.currentTime,inside?.11:.18);
  }
  function startCabin(ctx,tune){
    const motor=ctx.createOscillator(),air=ctx.createBufferSource();
    const exhaust=ctx.createBiquadFilter(),road=ctx.createBiquadFilter(),wind=ctx.createBiquadFilter();
    const rev=ctx.createGain(),roll=ctx.createGain(),rush=ctx.createGain();
    tune.wave??=ctx.createPeriodicWave(new Float32Array(tune.harmonics.length),new Float32Array(tune.harmonics));
    motor.setPeriodicWave(tune.wave);motor.frequency.value=22;
    air.buffer=noise;air.loop=true;
    exhaust.type="lowpass";exhaust.Q.value=.7;
    road.type=wind.type="bandpass";road.Q.value=1.1;wind.Q.value=.62;
    rev.gain.value=roll.gain.value=rush.gain.value=0;
    motor.connect(exhaust).connect(rev).connect(master);
    air.connect(road).connect(roll).connect(master);
    air.connect(wind).connect(rush).connect(master);
    motor.start();air.start(ctx.currentTime,Math.random()*noise.duration);
    cabin={tune,motor,air,exhaust,road,wind,rev,roll,rush,gear:0,at:-Infinity,speed:0,load:0,shift:-Infinity,
      nodes:[motor,air,exhaust,road,wind,rev,roll,rush]};
    if(tune.turbo){
      // A narrow band of the same airflow swells and cuts with the engine.
      const turbo=ctx.createBiquadFilter();
      turbo.type="bandpass";turbo.Q.value=4;
      air.connect(turbo).connect(rev);
      cabin.turbo=turbo;cabin.nodes.push(turbo);
    }
  }
  // Bake one short bodywork impact on demand. A downward pitch sweep carries
  // the weight, with irregular panel resonances audible on small speakers.
  function crashSample(ctx){
    const rate=24000,buffer=ctx.createBuffer(1,rate*.48,rate),data=buffer.getChannelData(0);
    const tau=2*Math.PI;
    let low=0;
    for(let i=0;i<data.length;i++){
      const t=i/rate,hz=tau*t,rattle=Math.max(0,t-.065);
      const phase=54*hz+9*(1-Math.exp(-80*t));
      const thud=(.86*Math.sin(phase)+.4*Math.sin(phase*2.09))*Math.exp(-13*t);
      const ring=(.33*Math.sin(321*hz)+.23*Math.sin(697*hz)+.18*Math.sin(1463*hz))*Math.exp(-17*t);
      const grit=Math.random()*2-1;
      low+=(grit-low)*.22;
      const metal=(1.2*low+.39*grit)*(Math.exp(-24*t)+.46*Math.exp(-39*Math.abs(t-.028)));
      const rebound=(.28*Math.sin(196*tau*rattle)+.13*Math.sin(493*tau*rattle)+.65*low+.13*grit)*Math.exp(-14*rattle);
      // Keep peak headroom for the tyres, air and nearby traffic.
      data[i]=.68*Math.tanh(thud+ring+metal+(rattle?rebound:0))*Math.min(1,t*1000);
    }
    return buffer;
  }
  function carImpact(strength){
    const force=fraction(strength),ctx=playing();
    if(!ctx||!force)return;
    if(force>=.35){
      if(!recordings.has("car-impact"))recordings.set("car-impact",crashSample(ctx));
      recorded("car-impact",.36+.64*force,1.08-.14*force+.04*Math.random());
      return;
    }
    const gain=.17+.83*force;
    tone(151,42,{gain:.21*gain,attack:.002,decay:.21});
    burst({type:"bandpass",frequency:470,q:.86,gain:.28*gain,decay:.13});
    burst({type:"highpass",frequency:1830,q:.6,gain:.074*gain,decay:.19});
    tone(407,180,{gain:.058*gain,type:"triangle",attack:.002,decay:.12,delay:.025});
  }
  function car(ride,speed){
    // Drivers receive the local collision callback. A passenger may receive
    // the same impact in multiple network frames, including after a stop.
    if(ride?.kind==="car"&&ride.driver&&ride.impactAt>passengerImpact){
      passengerImpact=ride.impactAt;
      carImpact(ride.impact);
    }
    skid(ride,speed);
    const ctx=playing();
    if(!ctx){if(cabin)stopCabin();return;}
    if(ride?.kind!=="car"||!Number.isFinite(speed)||speed<.3){
      if(!cabin||cabinStop!==null)return;
      for(const voice of [cabin.rev,cabin.roll,cabin.rush])voice.gain.setTargetAtTime(0,ctx.currentTime,.029);
      cabinStop=setTimeout(stopCabin,180);
      return;
    }
    const tune=Object.hasOwn(engines,ride.model)?engines[ride.model]:engines.suv;
    if(cabin&&cabin.tune!==tune)stopCabin();
    if(!cabin)startCabin(ctx,tune);
    if(cabinStop!==null){clearTimeout(cabinStop);cabinStop=null;cabin.at=-Infinity;}
    const c=cabin,now=ctx.currentTime,dt=now-c.at;
    if(dt<1/30)return;
    const kph=speed*3.6,pace=fraction(kph/200),moving=fraction(speed/3);
    const demand=fraction((speed-c.speed)/dt/(tune.loadAt??3)+fraction(ride.drift)*.5);
    // Remote velocities can arrive in small steps. Let revs decay between packets.
    c.load=ride.braking?0:Math.max(demand,c.load*Math.exp(-dt/.12));
    c.speed=speed;c.at=now;
    const spec=carSpec(ride.model),previous=c.gear;
    c.gear=localGear.get(ride)??gearFor(spec,kph,previous);
    const rpm=engineRpm(spec,kph,c.gear);
    if(tune.electric){
      const hz=62+226*rpm/spec.redline;
      c.motor.frequency.setTargetAtTime(hz,now,.065);
      c.exhaust.frequency.setTargetAtTime(hz*(1.55+2.2*c.load),now,.085);
      c.rev.gain.setTargetAtTime(moving*(.006+.03*c.load),now,.065);
    }else{
      if(previous&&c.gear>previous&&dt<.3)c.shift=now;
      const cut=now-c.shift>=spec.shiftTime?1:.38+.62*fraction((now-c.shift)/spec.shiftTime);
      c.motor.frequency.setTargetAtTime(rpm/60*(spec.cylinders/2/tune.harmonics.indexOf(1))*(1+.003*Math.sin(now*25)),now,.043);
      c.exhaust.frequency.setTargetAtTime(260+rpm*.063+c.load*640,now,.056);
      c.turbo?.frequency.setTargetAtTime(520+rpm*.11+c.load*780,now,.14);
      c.rev.gain.setTargetAtTime(moving*(.013+.072*c.load)*cut,now,.033);
    }
    const weather=localCabin.get(ride),opening=cabinExposure(ride);
    const spray=weather?.wet??0,snow=weather?.snow??0;
    tunnelReturn(ctx,c,weather?.covered,opening);
    c.air.playbackRate.setTargetAtTime(.74+.59*pace+.025*Math.sin(now*3.2),now,.1);
    c.road.frequency.setTargetAtTime((145+pace*320)*(1+opening*.4+spray*.7-snow*.3),now,.1);
    c.roll.gain.setTargetAtTime((.094+opening*.04+spray*.043-snow*.014)*Math.sqrt(pace)*moving,now,.085);
    c.wind.frequency.setTargetAtTime((390+pace*745)*(1+.83*opening),now,.16);
    c.rush.gain.setTargetAtTime((.083+.126*opening)*pace**1.42,now,.16);
  }
  // One shared noise loop drives both road scrub and the much narrower tire resonance.
  // Reuse it through quick changes of direction so repeated steering cannot stack voices.
  let rubber=null,skidStop=null;
  function stopSkid(){
    if(!rubber)return;
    clearTimeout(skidStop);skidStop=null;
    rubber.source.stop();
    for(const node of rubber.nodes)node.disconnect();
    rubber=null;
  }
  function skid(ride,speed){
    const slip=ride?.kind==="car"?fraction(ride.drift):0;
    const pace=Number.isFinite(speed)?fraction((Math.abs(speed)-1.8)/30):0;
    if(slip<=.035||!pace){
      if(!rubber||skidStop!==null)return;
      const now=context.currentTime;
      rubber.scrub.gain.setTargetAtTime(0,now,.038);
      rubber.squeal.gain.setTargetAtTime(0,now,.027);
      skidStop=setTimeout(stopSkid,205);
      return;
    }
    const ctx=playing();
    if(!ctx){stopSkid();return;}
    const now=ctx.currentTime;
    if(!rubber){
      const source=ctx.createBufferSource(),road=ctx.createBiquadFilter(),tire=ctx.createBiquadFilter();
      const scrub=ctx.createGain(),squeal=ctx.createGain();
      source.buffer=noise;source.loop=true;
      road.type=tire.type="bandpass";road.Q.value=.88;tire.Q.value=19;
      road.frequency.value=1160;tire.frequency.value=760;
      scrub.gain.value=squeal.gain.value=0;
      source.connect(road);road.connect(scrub);scrub.connect(master);
      source.connect(tire);tire.connect(squeal);squeal.connect(master);
      source.start(now,Math.random()*noise.duration);
      rubber={source,road,tire,scrub,squeal,nodes:[source,road,tire,scrub,squeal],at:-Infinity};
    }
    if(skidStop!==null){clearTimeout(skidStop);skidStop=null;}
    else if(now-rubber.at<1/30)return;
    rubber.at=now;
    const {source,road,tire,scrub,squeal}=rubber;
    const pressure=(slip-.035)/.965,load=Math.sqrt(pace*pressure);
    const tread=now+.004*Math.sin(now*11.1)*pace;
    const chatter=Math.sin(tread*38.3)+.58*Math.sin(tread*67.1);
    source.playbackRate.setTargetAtTime(.71+.36*pace+.12*pressure+.018*chatter,now,.033);
    road.frequency.setTargetAtTime(740+1150*pace+320*pressure,now,.035);
    tire.frequency.setTargetAtTime(560+260*pace+355*pressure+34*chatter,now,.021);
    scrub.gain.setTargetAtTime((.12+.11*(1-pressure))*load,now,.029);
    squeal.gain.setTargetAtTime(1.24*load*pressure*(.82+.18*pace)*(1+.064*chatter),now,.044);
  }
  function stopRain(){
    clearTimeout(rainStop);rainStop=null;
    if(!rainfall)return;
    for(const {source,volume} of rainfall.values()){source.stop();source.disconnect();volume.disconnect();}
    rainfall=null;
  }
  // One layer of the rain, started silent the first time it is wanted.
  function rainLayer(ctx,name,gain){
    let layer=rainfall.get(name);
    if(!layer){
      const buffer=recordings.get(name);
      if(!gain)return;
      if(!buffer){bake(name);return;}
      const source=ctx.createBufferSource(),volume=ctx.createGain();
      source.buffer=buffer;source.loop=true;volume.gain.value=0;
      source.connect(volume);volume.connect(master);source.start(0,Math.random()*buffer.duration);
      rainfall.set(name,layer={source,volume});
    }
    layer.volume.gain.setTargetAtTime(gain,ctx.currentTime,.16);
  }
  // In the open the rain is a bright wash with drops pattering through it; under an umbrella
  // or an awning it is a dull drumming on the cover. The two cross over as cover comes and goes.
  function rain(strength,covered=false,ride){
    const ctx=playing(),amount=localCabin.get(ride)?.covered?0:fraction(strength);
    if(!ctx||amount<.02){
      if(rainfall&&rainStop===null){
        for(const {volume} of rainfall.values())volume.gain.setTargetAtTime(0,context.currentTime,.09);
        rainStop=setTimeout(stopRain,440);
      }
      return;
    }
    rainfall??=new Map();
    clearTimeout(rainStop);rainStop=null;
    const opening=covered?0:cabinExposure(ride);
    rainLayer(ctx,"rain/open",opening*amount*foleyLevels.rain);
    rainLayer(ctx,"rain/cover",(1-opening)*amount*foleyLevels.rainCover);
  }
  function stopStream(){
    clearTimeout(brookStop);brookStop=null;
    if(!brook)return;
    const {source,parts}=brook;
    source.stop();source.disconnect();
    for(const part of parts)part.disconnect();
    brook=null;
  }
  // Running water: a bright babble beside the stream and a deeper rush by the waterfall.
  function stream(nearness,falls=0){
    const ctx=playing(),flow=fraction(nearness),rush=fraction(falls);
    if(!ctx||flow<.02&&rush<.02){
      if(brook&&brookStop===null){
        brook.babble.gain.setTargetAtTime(0,context.currentTime,.12);
        brook.roar.gain.setTargetAtTime(0,context.currentTime,.12);
        brookStop=setTimeout(stopStream,600);
      }
      return;
    }
    if(!brook){
      const source=ctx.createBufferSource(),bright=ctx.createBiquadFilter(),babble=ctx.createGain();
      const deep=ctx.createBiquadFilter(),roar=ctx.createGain(),ripple=ctx.createOscillator(),depth=ctx.createGain();
      source.buffer=noise;source.loop=true;source.playbackRate.value=.83;
      bright.type="bandpass";bright.frequency.value=1750;bright.Q.value=.55;
      deep.type="lowpass";deep.frequency.value=620;deep.Q.value=.4;
      babble.gain.value=0;roar.gain.value=0;
      // A slow wobble keeps the babble from sounding like steady hiss.
      ripple.frequency.value=.37;depth.gain.value=420;ripple.connect(depth);depth.connect(bright.frequency);
      source.connect(bright);bright.connect(babble);babble.connect(master);
      source.connect(deep);deep.connect(roar);roar.connect(master);
      source.start();ripple.start();
      brook={source,babble,roar,parts:[bright,babble,deep,roar,ripple,depth]};
    }
    clearTimeout(brookStop);brookStop=null;
    brook.babble.gain.setTargetAtTime(flow**1.4*.05+rush*.05,ctx.currentTime,.25);
    brook.roar.gain.setTargetAtTime(rush**1.3*.17+flow*.012,ctx.currentTime,.25);
  }
  // A short burst of filtered noise: a clap, a cast line, a ball through the net.
  function burst({type="lowpass",frequency=900,q=1,gain=.2,attack=.004,decay=.09,rate=1,delay=0,pan=null}){
    const ctx=playing();
    if(!ctx)return;
    const start=ctx.currentTime+delay,source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),amp=ctx.createGain();
    source.buffer=noise;source.playbackRate.value=rate;
    filter.type=type;filter.frequency.value=frequency;filter.Q.value=q;
    amp.gain.setValueAtTime(.0001,start);amp.gain.linearRampToValueAtTime(gain,start+attack);
    amp.gain.exponentialRampToValueAtTime(.0001,start+attack+decay);
    source.connect(filter);filter.connect(amp);const stereo=locate(ctx,amp,pan);
    source.loop=attack+decay>noise.duration/rate;source.onended=()=>{source.disconnect();filter.disconnect();amp.disconnect();stereo?.disconnect();};
    source.start(start);source.stop(start+attack+decay+.05);
  }
  function tone(from,to,{gain=.12,attack=.01,decay=.25,type="sine",delay=0,pan=null}={}){
    const ctx=playing();
    if(!ctx)return;
    const start=ctx.currentTime+delay,voice=ctx.createOscillator(),amp=ctx.createGain();
    voice.type=type;voice.frequency.setValueAtTime(from,start);voice.frequency.exponentialRampToValueAtTime(to,start+attack+decay);
    amp.gain.setValueAtTime(.0001,start);amp.gain.linearRampToValueAtTime(gain,start+attack);
    amp.gain.exponentialRampToValueAtTime(.0001,start+attack+decay);
    voice.connect(amp);const stereo=locate(ctx,amp,pan);
    voice.onended=()=>{voice.disconnect();amp.disconnect();stereo?.disconnect();};
    voice.start(start);voice.stop(start+attack+decay+.05);
  }

  function stopShow(){
    if(!show)return;
    const {output,voices}=show;
    show=null;output.disconnect();
    for(const voice of voices)voice.stop();
  }
  function showTone(state,start,pitch,length,volume,type,attack){
    const voice=context.createOscillator(),amp=context.createGain(),end=start+length;
    voice.type=type;voice.frequency.value=pitch;
    amp.gain.setValueAtTime(.0001,start);
    amp.gain.linearRampToValueAtTime(volume,start+attack);
    amp.gain.exponentialRampToValueAtTime(.0001,end);
    voice.connect(amp);amp.connect(state.output);
    state.voices.add(voice);
    voice.onended=()=>{state.voices.delete(voice);voice.disconnect();amp.disconnect();};
    voice.start(start);voice.stop(end+.014);
  }
  function plazaShow(state){
    const ctx=playing();
    if(!ctx||!state){stopShow();return;}
    const {startAt,clock,distance}=state,elapsed=clock-startAt;
    if(!Number.isFinite(elapsed)||!Number.isFinite(distance)||startAt<=0||elapsed>=PLAZA_SHOW_DURATION_MS||
      elapsed<-3_000||distance>=PLAZA_SHOW_HEARING_METRES){stopShow();return;}
    if(show?.startAt!==startAt){
      stopShow();
      const output=ctx.createGain();output.gain.value=0;output.connect(master);
      show={startAt,output,voices:new Set(),nextBeat:Math.max(0,Math.floor(elapsed/PLAZA_SHOW_BEAT_MS)),volumeAt:-Infinity};
    }
    const now=ctx.currentTime;
    if(now-show.volumeAt>=.045){
      const proximity=fraction(1-distance/PLAZA_SHOW_HEARING_METRES)**1.52;
      show.output.gain.setTargetAtTime(.79*proximity,now,.11);show.volumeAt=now;
    }
    // Schedule ahead in audio time from the current server-clock estimate. Joining
    // halfway through the show continues on the same beat as everyone already there.
    show.nextBeat=Math.max(show.nextBeat,Math.floor(elapsed/PLAZA_SHOW_BEAT_MS));
    while(show.nextBeat<PLAZA_SHOW_BEATS&&show.nextBeat*PLAZA_SHOW_BEAT_MS<elapsed+155){
      const beat=show.nextBeat++,beatOffset=beat*PLAZA_SHOW_BEAT_MS;
      for(const {voice,note,length,offset,gain} of plazaShowNotes(beat)){
        const delay=(beatOffset-elapsed)/1_000+offset;
        if(delay<-.075)continue;
        const at=now+Math.max(.008,delay),pitch=440*2**((note-69)/12);
        const limited=Math.min(length,Math.max(.03,(PLAZA_SHOW_DURATION_MS-beatOffset)/1_000-offset));
        showTone(show,at,pitch,limited,gain,voice==="bass"?"triangle":"sine",voice==="pad"?.16:.018);
        if(voice==="bell")showTone(show,at,pitch*2.011,limited*.50,gain*.26,"sine",.012);
      }
    }
  }
  return {
    get enabled(){return enabled;},
    get volume(){return enabled?level:0;},
    get output(){return playing()?master:null;},
    wake:ready,
    toggle(){
      setEnabled(!enabled);return enabled;
    },
    setVolume(percent){
      if(!Number.isFinite(percent))return;
      const next=Math.max(0,Math.min(100,Math.round(percent)));
      if(next>0){level=next;save("jeongdong-volume",String(level));}
      if(enabled!==(next>0))setEnabled(next>0);
      else{syncOutput();if(enabled)ready();}
    },
    door(model,enter,passenger=false){
      if(!playing())return;
      const heavy=["suv","box","peak","wagon"].includes(model),pan=passenger?.52:-.52;
      burst({type:"bandpass",frequency:2650,q:1.6,decay:.043,gain:.19,pan});
      tone(340,137,{decay:.068,gain:.055,delay:.036,pan});
      burst({frequency:530,q:1.7,decay:.22,gain:.16,delay:.08,pan});
      const delay=enter?.843:.861;
      burst({frequency:920,q:1.1,gain:.38,decay:.098,delay,pan});
      tone(heavy?124:165,heavy?48:63,{decay:.202,gain:.168,delay,pan});
      burst({type:"highpass",frequency:2600,decay:.035,gain:.038,delay:delay+.042,pan});
      if(enter&&!passenger){
        const electric=["evy","gt"].includes(model);
        tone(electric?530:53,electric?792:108,{attack:.126,decay:.42,gain:electric?.018:.064,type:electric?"sine":"triangle",delay:.6});
      }
    },
    bus,plazaShow,rain,stream,preparePiano,pianoNote,parkRide,skid,car,carImpact,
    // A foot flicking the surface of the stream.
    washHands(){
      for(let i=0;i<5;i++)burst({type:"bandpass",frequency:1850+i%2*390,q:.62,gain:.048,attack:.13,decay:.52,delay:i*.44,rate:1.12});
    },
    fishingCue(kind,tension=0){
      if(kind==="cast")burst({type:"bandpass",frequency:1650,q:.6,gain:.066,attack:.035,decay:.16});
      else if(kind==="snap")tone(670,160,{gain:.09,attack:.002,decay:.075,type:"triangle"});
      else burst({type:"highpass",frequency:1900+1350*tension,q:1.3,gain:.033+.017*tension,decay:.025});
    },
    // Water thrown up by a hand, a paddle or a foot.
    splash(){
      foley("splash/"+foleyTake(lastTake,"splash",foleyTakes.splash),foleyLevels.splash*(.85+.3*Math.random()),.94+.12*Math.random());
    },
    busking(note,proximity,pan=null){
      const gain=.072*fraction(proximity)**1.8;
      if(note==null||gain<.001)return;
      const pitch=440*2**((note-69)/12);
      tone(pitch,pitch,{pan,gain,attack:.008,decay:.43,type:"triangle"});
      tone(pitch*2,pitch*2,{pan,gain:gain*.21,attack:.005,decay:.16});
      if(note===67||note===64)tone(pitch/2,pitch/2,{pan,gain:gain*.42,attack:.013,decay:.48,type:"triangle"});
    },
    highFive(proximity,pan){
      const force=fraction(proximity)**1.3;
      burst({frequency:970,q:1.2,gain:.27*force,attack:.002,decay:.058,pan});
      burst({type:"bandpass",frequency:3050,q:.86,gain:.16*force,attack:.002,decay:.075,delay:.004,pan});
    },
    clink(){
      tone(1530,1516,{gain:.043,attack:.004,decay:.16});
      tone(2294,2284,{gain:.019,attack:.005,decay:.095,delay:.003});
      tone(3181,3164,{gain:.009,attack:.005,decay:.058,delay:.004});
    },
    diningBell(){
      tone(2060,2052,{gain:.065,attack:.004,decay:.24});
      tone(3090,3080,{gain:.022,attack:.003,decay:.15});
    },
    arcadeBeat(lane,strong){
      const pitch=[262,330,392,440][lane];
      tone(pitch,pitch,{gain:.075,attack:.006,decay:.21,type:"triangle"});
      tone(strong?139:95,53,{gain:strong?.16:.085,attack:.003,decay:.20});
    },
    moleImpact(hit){
      if(!recorded(hit?"mallet":"board",hit?.56:.16,hit?1.1:.84,.09)){
        tone(hit?205:135,65,{gain:hit?.14:.045,attack:.003,decay:.105,delay:.09});
      }
    },
    basketImpact(kind,strength){
      const gain=fraction(strength);
      if(kind==="score"){
        burst({type:"bandpass",frequency:1320,q:.8,gain:.078,decay:.15});
        tone(523,530,{gain:.035,attack:.008,decay:.16});
      }else if(kind==="rim"){
        tone(610,598,{gain:.075*gain,attack:.003,decay:.17,type:"triangle"});
        tone(967,952,{gain:.020*gain,attack:.002,decay:.10});
      }else{
        const board=kind==="backboard";
        if(board&&recorded("board",gain*.34,.8))return;
        tone(board?196:103,board?129:59,{gain:.17*gain,attack:.003,decay:board?.115:.083});
        burst({type:"bandpass",frequency:board?710:420,q:.72,gain:.10*gain,decay:.066});
      }
    },
    // One footfall on the ground named. `foot` (0 or 1) leans it a little to its side, a
    // running step is harder and shorter, and `landing` (0 to 1) is both feet after a jump.
    step(surface,{running=false,foot=0,landing=0,gain=1}={}){
      const take=stepTake(lastTake,surface,{running,foot,landing,gain});
      foley(take.name,take.gain,take.rate,0,take.pan);
    },
    chirp(relativeGain=1,pan=null){
      const gain=.03*fraction(relativeGain);
      if(!gain)return;
      if(recorded(Math.random()<.5?"bird-1":"bird-2",gain*9,.97+Math.random()*.06,0,pan))return;
      const base=2400+Math.random()*1400,notes=2+Math.floor(Math.random()*3);
      for(let i=0;i<notes;i++)tone(base,base*(1.2+Math.random()*.3),{pan,gain,attack:.008,decay:.07,delay:i*.11});
    },
    gull(relativeGain=1,pan=null){
      const gain=foleyLevels.gull*fraction(relativeGain);if(!gain)return;
      foley("gull/"+foleyTake(lastTake,"gull",foleyTakes.gull),gain,.95+Math.random()*.1,0,pan);
    },
    // A cricket somewhere off to one side.
    cricket(pan=Math.random()*1.4-.7){
      foley("cricket/"+foleyTake(lastTake,"cricket",foleyTakes.cricket),foleyLevels.cricket*(.7+.6*Math.random()),.96+Math.random()*.08,0,pan);
    },
    meow(relativeGain=1,pan=null){
      const gain=.07*fraction(relativeGain);
      if(!gain)return;
      if(recorded(Math.random()<.5?"cat-short":"cat-long",gain*6.3,.95+Math.random()*.1,0,pan))return;
      tone(620,880,{pan,gain,attack:.05,decay:.12,type:"triangle"});
      tone(880,520,{pan,gain,attack:.02,decay:.32,type:"triangle",delay:.16});
    },
    chime(mode){
      const notes=mode==="bus"?[784,988]:[659,523,659,784];
      notes.forEach((pitch,i)=>foley("bell/"+pitch,foleyLevels.bell,1,i*.26));
    },
    drum(relativeGain=1,pan=null){
      const gain=foleyLevels.drum*fraction(relativeGain);if(!gain)return;
      foley("drum/"+foleyTake(lastTake,"drum",foleyTakes.drum),gain,1,0,pan);
    }
  };
}
