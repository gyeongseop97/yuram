import assert from "node:assert/strict";
import {setTimeout as wait} from "node:timers/promises";
import {makeSound} from "../public/sound.js";
import {localCabin} from "../public/daegu-car.js";

// Follow the real mixer routing and scheduled targets without an audio device.
const page=new EventTarget();
globalThis.addEventListener=page.addEventListener.bind(page);
globalThis.document=Object.assign(new EventTarget(),{hidden:false});
globalThis.fetch=async()=>({ok:false});
const nodes=[],sources=[];
class Param {
  value=0;updates=0;
  setTargetAtTime(value,at,tau){
    assert(Number.isFinite(value)&&Number.isFinite(at)&&tau>0);
    this.value=value;this.updates++;
  }
  setValueAtTime(value){this.value=value;}
  cancelScheduledValues(){}
}
class Node {
  outputs=[];
  constructor(fields){Object.assign(this,fields);nodes.push(this);}
  connect(out){this.outputs.push(out);return out;}
  disconnect(){this.disconnected=true;}
  start(){assert(!this.started);this.started=true;sources.push(this);}
  stop(){assert(this.started&&!this.stopped);this.stopped=true;}
}
class Context extends EventTarget {
  state="running";currentTime=0;sampleRate=44100;destination={};
  createBuffer(_,length,rate){const data=new Float32Array(length);return {duration:length/rate,getChannelData:()=>data};}
  createGain(){return new Node({gain:new Param()});}
  createDelay(){return new Node({delayTime:new Param()});}
  createBiquadFilter(){return new Node({frequency:new Param(),Q:new Param()});}
  createBufferSource(){return new Node({playbackRate:new Param(),detune:new Param()});}
  createPeriodicWave(real,imag){assert.equal(real.length,imag.length);return imag;}
  createOscillator(){return new Node({frequency:new Param(),setPeriodicWave(wave){this.wave=wave;}});}
}
globalThis.window={AudioContext:Context};
const audio=makeSound(),sport={kind:"car",model:"sport"};
audio.car(sport,10);assert.equal(nodes.length,0);
const ctx=audio.wake(),master=audio.output;
audio.car(null);audio.car({kind:"bus"},12);audio.car(sport,0);audio.car(sport,NaN);
assert.equal(sources.length,0);
const drive=(kph,ride=sport,step=.05)=>{ctx.currentTime+=step;audio.car(ride,kph/3.6);};
drive(8);
const [motor,air]=sources;
assert(motor.wave&&air.loop);
const gains=[motor,air].flatMap(n=>n.outputs.map(filter=>{
  const out=filter.outputs[0];assert.equal(out.outputs[0],master);return out.gain;
}));
const [rev,roll,wind]=gains,slow=gains.map(g=>g.value);
for(let i=0;i<120;i++)drive(9+53*i/119,sport,1/120);
assert(motor.frequency.updates>20&&motor.frequency.updates<=31);
assert(gains.every((g,i)=>g.value>slow[i]));
const peak=motor.frequency.value,loud=rev.value;
drive(64);
assert(motor.frequency.value<peak&&rev.value<loud,"upshift should briefly cut power and lower pitch");
drive(62);assert(motor.frequency.value<peak*.85,"do not hunt between gears");
drive(92);assert(rev.value>loud*.8);
const breeze=wind.value,rumble=roll.value;
drive(180,{...sport,driver:"friend"});
assert(wind.value>breeze&&roll.value>rumble,"passenger hears faster airflow and tyre roll");
drive(160,{...sport,braking:true});assert(rev.value<loud*.35);
const quiet={kind:"car",model:"sport",controls:16};
drive(100,quiet);
const shutWind=wind.value;
quiet.controls|=8;drive(100,quiet);
assert(wind.value>shutWind*1.8);
assert(!nodes.some(n=>n.delayTime));
localCabin.set(quiet,{covered:true});drive(100,quiet);
assert.equal(nodes.filter(n=>n.delayTime).length,2);
const echo=motor.outputs[0].outputs[0].outputs[1].gain;
assert(echo.value>.6);
localCabin.set(quiet,{covered:false});drive(100,quiet);
assert.equal(echo.value,0);
audio.car(null);assert(gains.every(g=>g.value===0));
drive(20);await wait(210);
assert.equal(sources.length,2);assert(!motor.stopped&&rev.value>0);
drive(0);await wait(210);
const stopped=()=>assert(sources.every(s=>s.stopped)&&nodes.every(n=>n===master||n.disconnected));
stopped();
drive(42,{...sport,model:"sedan"});assert.notEqual(sources[2].wave,motor.wave);
drive(42,{...sport,model:"suv"});assert(sources[2].stopped&&sources[3].stopped);
for(const model of ["box","coupe","mini"]){
  const previous=sources.at(-2);
  drive(48,{...sport,model});
  assert.ok(previous.stopped);
  assert.notEqual(sources.at(-2).wave,previous.wave);
}
const gt={...sport,model:"gt"},cross={...sport,model:"cross"};
drive(10,gt);
const [electric,road]=sources.slice(-2),hum=electric.outputs[0].outputs[0].gain;
const [tyres,airflow]=road.outputs.map(filter=>filter.outputs[0].gain);
for(let kph=11;kph<=235;kph++){
  const pitch=electric.frequency.value;
  drive(kph,gt);
  assert(kph===89?electric.frequency.value<pitch:electric.frequency.value>pitch,"GT rear gearbox shifts once at 89 km/h");
}
const top=electric.frequency.value,pull=hum.value;
assert(pull>0&&pull<loud*.5&&tyres.value>0&&airflow.value>0);
drive(235,gt,.5);
assert.equal(electric.frequency.value,top,"steady electric pitch at cruise");
assert(hum.value<pull*.25);
drive(180,{...gt,braking:true});
assert(electric.frequency.value<top&&hum.value<pull*.25);
drive(43,cross);
assert(electric.stopped&&road.stopped);
const [four,intake]=sources.slice(-2),turbo=intake.outputs[2];
assert.equal(turbo.outputs[0],four.outputs[0].outputs[0]);
const low=turbo.frequency.value;
drive(46,cross);
const boost=turbo.frequency.value,beforeShift=four.frequency.value;
assert(boost>low);
drive(50,cross);
assert(four.frequency.value<beforeShift,"the crossover shifts under load");
drive(42,{...cross,braking:true});
assert(turbo.frequency.value<boost);
drive(65,{...sport,drift:.8});assert.equal(sources.filter(s=>!s.stopped).length,3);
assert(turbo.disconnected);
audio.setVolume(0);stopped();drive(30);stopped();
audio.setVolume(40);drive(30);assert.equal(master.gain.value,.4);
document.hidden=true;document.dispatchEvent(new Event("visibilitychange"));stopped();
document.hidden=false;drive(50);ctx.state="suspended";ctx.dispatchEvent(new Event("statechange"));stopped();
ctx.state="running";drive(55);page.dispatchEvent(new Event("pagehide"));stopped();
const rider={...sport,driver:"friend",impactAt:1200,impact:1};
const count=sources.length;
audio.car({...rider,driver:null},0);
assert.equal(sources.length,count,"local driver uses the collision callback");
for(let i=0;i<20;i++)audio.car(rider,0);
assert.equal(sources.length,count+1,"play one passenger crash, even when stopped");
const crash=sources.at(-1),wave=crash.buffer.getChannelData(0);
const crashPeak=Math.max(...wave.map(Math.abs));
assert(crashPeak>.5&&crashPeak<.69,"strong impact with headroom");
assert(crash.outputs[0].gain.value===1&&crash.outputs[0].outputs[0]===master);
crash.onended();assert(crash.disconnected);
audio.carImpact(.52);
assert.equal(sources.at(-1).buffer,crash.buffer);
assert(sources.at(-1).outputs[0].gain.value<1);
audio.setVolume(0);audio.carImpact(1);assert.equal(sources.length,count+2);
console.log("Cabin audio: revs, gear changes, electric GT, turbo crossover, rolling, airflow, passenger, skid, crash, mute and releases passed.");
