import {PLAZA_SHOW_BEAT_MS,PLAZA_SHOW_BEATS,PLAZA_SHOW_DURATION_MS,PLAZA_SHOW_HEARING_METRES,plazaShowNotes} from "./plaza-show.js";

import {makeRideAudio} from "./gyeongju-world-audio.js";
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
  async function loadRecording(ctx,name,extension="wav"){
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

  function startEngine(ctx){
    const motor=ctx.createOscillator(),rattle=ctx.createOscillator(),tires=ctx.createBufferSource();
    const rattleLevel=ctx.createGain(),tireLevel=ctx.createGain(),tireBand=ctx.createBiquadFilter();
    const muffler=ctx.createBiquadFilter(),volume=ctx.createGain();
    motor.type=rattle.type="triangle";
    motor.frequency.value=43;rattle.frequency.value=89;rattleLevel.gain.value=.13;
    tires.buffer=noise;tires.loop=true;
    tireBand.type="bandpass";tireBand.frequency.value=135;tireBand.Q.value=.78;tireLevel.gain.value=.10;
    muffler.type="lowpass";muffler.frequency.value=260;muffler.Q.value=.56;volume.gain.value=0;
    motor.connect(muffler);rattle.connect(rattleLevel);rattleLevel.connect(muffler);
    tires.connect(tireBand);tireBand.connect(tireLevel);tireLevel.connect(muffler);
    muffler.connect(volume);const stereo=locate(ctx,volume);
    const sources=[motor,rattle,tires];
    for(const source of sources)source.start();
    engine={motor,rattle,tireLevel,tireBand,muffler,volume,sources,stereo,
      nodes:[...sources,rattleLevel,tireLevel,tireBand,muffler,volume],at:-Infinity};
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
  function bus(source){
    const ctx=playing(),inside=Boolean(source?.inside),distance=source?.distance;
    const proximity=inside?1:fraction(1-distance/62)**1.75;
    if(!source||!ctx||proximity<.004){fadeEngine();return;}
    if(!engine)startEngine(ctx);
    if(engineStop!==null){clearTimeout(engineStop);engineStop=null;engine.at=-Infinity;}
    const now=ctx.currentTime;
    if(now-engine.at<.05)return;
    engine.at=now;
    engine.stereo?.pan.setTargetAtTime(inside?0:source.pan??0,now,.10);
    const speed=source.moving?fraction((source.speed??8)/13):0;
    const motorPitch=43+speed*43;
    engine.motor.frequency.setTargetAtTime(motorPitch,now,.12);
    engine.rattle.frequency.setTargetAtTime(motorPitch*2.07,now,.12);
    engine.tireBand.frequency.setTargetAtTime(135+speed*450,now,.18);
    engine.tireLevel.gain.setTargetAtTime(.075+speed*.24,now,.16);
    engine.muffler.frequency.setTargetAtTime(inside?155+speed*115:265+speed*350,now,.19);
    engine.volume.gain.setTargetAtTime(proximity*(inside?.085:.115)*(.68+speed*.32),now,.11);
  }
  // Shift speeds are in km/h. loadAt sets full engine sound in m/s².
  // One oscillator and one noise source serve the cabin.
  const engines={
    suv:{rpm:4900,gears:[38,66,96,134],harmonics:[0,.52,1,.23,.41,.14,.18,.05,.09]},
    sedan:{rpm:6100,gears:[47,78,109,151],harmonics:[0,.27,1,.14,.49,.13,.21,.07,.11]},
    sport:{rpm:8100,loadAt:6,gears:[63,101,139,177,214],harmonics:[0,.39,.25,1,.18,.23,.55,.11,.15,.31,.07,.06,.16]},
    box:{rpm:5400,gears:[43,76,111,141,175],harmonics:[0,.66,1,.33,.6,.13,.31,.09,.16]},
    coupe:{rpm:7600,loadAt:6,gears:[55,91,124,154,187,226],harmonics:[0,.31,.4,1,.17,.33,.46,.07,.21,.23,.1,.05,.08]},
    mini:{rpm:6500,gears:[39,68,97,126,162],harmonics:[0,.47,1,.1,.27,.22,.39,.11,.16]},
    gt:{electric:true,kph:235,loadAt:6,harmonics:[0,1,.32,.08,.12]},
    cross:{turbo:true,rpm:6700,loadAt:5,gears:[46,77,108,139,168,202],harmonics:[0,.38,1,.14,.68,.12,.27,.05,.14]}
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
    if(tune.electric){
      // Fixed reduction: speed sets pitch, torque brings out the upper harmonics.
      const hz=62+226*fraction(kph/tune.kph);
      c.motor.frequency.setTargetAtTime(hz,now,.065);
      c.exhaust.frequency.setTargetAtTime(hz*(1.55+2.2*c.load),now,.085);
      c.rev.gain.setTargetAtTime(moving*(.006+.03*c.load),now,.065);
    }else{
      // Separate up/down thresholds avoid searching for a gear at a steady speed.
      const previous=c.gear;
      while(c.gear<tune.gears.length-1&&kph>tune.gears[c.gear])c.gear++;
      while(c.gear&&kph<tune.gears[c.gear-1]*.8)c.gear--;
      if(c.gear>previous&&dt<.3)c.shift=now;
      const rpm=1100+(tune.rpm-1100)*fraction(kph/tune.gears[c.gear]);
      const cut=1-.76*fraction(1-(now-c.shift)/.115);
      c.motor.frequency.setTargetAtTime(rpm/60*(1+.003*Math.sin(now*25)),now,.043);
      c.exhaust.frequency.setTargetAtTime(260+rpm*.063+c.load*640,now,.056);
      c.turbo?.frequency.setTargetAtTime(520+rpm*.11+c.load*780,now,.14);
      c.rev.gain.setTargetAtTime(moving*(.013+.072*c.load)*cut,now,.033);
    }
    c.air.playbackRate.setTargetAtTime(.74+.59*pace+.025*Math.sin(now*3.2),now,.1);
    c.road.frequency.setTargetAtTime(145+pace*320,now,.1);
    c.roll.gain.setTargetAtTime(.115*Math.sqrt(pace)*moving,now,.065);
    c.wind.frequency.setTargetAtTime(440+pace*910,now,.105);
    c.rush.gain.setTargetAtTime((tune===engines.sport?.195:.134)*pace**1.42,now,.09);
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
    const chatter=Math.sin(now*38.3)+.58*Math.sin(now*67.1);
    source.playbackRate.setTargetAtTime(.71+.36*pace+.12*pressure+.018*chatter,now,.033);
    road.frequency.setTargetAtTime(740+1150*pace+320*pressure,now,.035);
    tire.frequency.setTargetAtTime(560+260*pace+355*pressure+34*chatter,now,.021);
    scrub.gain.setTargetAtTime(.16*load,now,.019);
    squeal.gain.setTargetAtTime(1.32*load*pressure*(1+.064*chatter),now,.029);
  }
  function stopRain(){
    clearTimeout(rainStop);rainStop=null;
    if(!rainfall)return;
    const {source,filter,volume}=rainfall;
    source.stop();source.disconnect();filter.disconnect();volume.disconnect();rainfall=null;
  }
  function rain(strength,covered=false){
    const ctx=playing(),amount=fraction(strength);
    if(!ctx||amount<.02){
      if(rainfall&&rainStop===null){
        rainfall.volume.gain.setTargetAtTime(0,context.currentTime,.09);
        rainStop=setTimeout(stopRain,440);
      }
      return;
    }
    if(!rainfall){
      const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),volume=ctx.createGain();
      source.buffer=noise;source.loop=true;filter.type="lowpass";filter.Q.value=.32;
      volume.gain.value=0;source.connect(filter);filter.connect(volume);volume.connect(master);source.start();
      rainfall={source,filter,volume};
    }
    clearTimeout(rainStop);rainStop=null;
    rainfall.filter.frequency.setTargetAtTime(covered?760:3600,ctx.currentTime,.18);
    rainfall.volume.gain.setTargetAtTime(amount*(covered?.036:.095),ctx.currentTime,.15);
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
  // A short burst of filtered noise: the body of a footstep, a splash or a drum.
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
    splash(){
      burst({type:"bandpass",frequency:1500+Math.random()*500,q:.8,gain:.085,attack:.006,decay:.15,rate:.9});
      burst({type:"lowpass",frequency:420,gain:.05,decay:.11,rate:.5});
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
    step(surface){
      if(surface==="snow"){
        burst({type:"bandpass",frequency:890,q:.74,gain:.073,attack:.019,decay:.14,rate:.73});
        burst({type:"highpass",frequency:2650,gain:.016,decay:.092,delay:.025});
      }else if(surface==="wet"){
        burst({frequency:580,gain:.099,decay:.078});
        burst({type:"bandpass",frequency:2190,q:1.1,gain:.046,decay:.083,delay:.029});
      }else if(surface==="wood")burst({frequency:380,gain:.17,decay:.07});
      else burst({type:"bandpass",frequency:1500,q:.9,gain:.075,decay:.05});
    },
    chirp(relativeGain=1,pan=null){
      const gain=.03*fraction(relativeGain);
      if(!gain)return;
      if(recorded(Math.random()<.5?"bird-1":"bird-2",gain*9,.97+Math.random()*.06,0,pan))return;
      const base=2400+Math.random()*1400,notes=2+Math.floor(Math.random()*3);
      for(let i=0;i<notes;i++)tone(base,base*(1.2+Math.random()*.3),{pan,gain,attack:.008,decay:.07,delay:i*.11});
    },
    gull(relativeGain=1){
      const gain=.045*fraction(relativeGain);if(!gain)return;
      tone(950,1580,{gain,attack:.045,decay:.18,type:"triangle"});
      tone(1520,780,{gain:gain*.83,attack:.025,decay:.28,delay:.14,type:"triangle"});
      tone(1340,930,{gain:gain*.46,attack:.028,decay:.20,delay:.52,type:"triangle"});
    },
    cricket(){for(let i=0;i<4;i++)tone(4300,4250,{gain:.016,attack:.004,decay:.03,delay:i*.055,type:"triangle"});},
    meow(relativeGain=1,pan=null){
      const gain=.07*fraction(relativeGain);
      if(!gain)return;
      if(recorded(Math.random()<.5?"cat-short":"cat-long",gain*6.3,.95+Math.random()*.1,0,pan))return;
      tone(620,880,{pan,gain,attack:.05,decay:.12,type:"triangle"});
      tone(880,520,{pan,gain,attack:.02,decay:.32,type:"triangle",delay:.16});
    },
    chime(mode){
      const notes=mode==="bus"?[784,988]:[659,523,659,784];
      notes.forEach((pitch,i)=>tone(pitch,pitch,{gain:.1,decay:.5,delay:i*.26}));
    },
    drum(){burst({frequency:150,gain:.5,decay:.36,rate:.35});}
  };
}
