import assert from "node:assert/strict";
import {setTimeout as wait} from "node:timers/promises";
import {makeSound} from "../public/sound.js";

// Exercise the live mixer without an audio device or downloading recordings.
const page=new EventTarget();
globalThis.document=Object.assign(new EventTarget(),{hidden:false});
globalThis.addEventListener=page.addEventListener.bind(page);
globalThis.fetch=async()=>({ok:false});
let contexts=0;
class Param {
  value=0;updates=0;
  setTargetAtTime(value,now,tau){
    assert.ok(Number.isFinite(value)&&Number.isFinite(now)&&tau>0);
    this.value=value;this.updates++;
  }
  setValueAtTime(value){this.value=value;}
  cancelScheduledValues(){}
}
class MixerNode {
  outputs=[];
  connect(output){this.outputs.push(output);return output;}
  disconnect(){this.disconnected=true;}
}
class Context extends EventTarget {
  currentTime=0;sampleRate=44100;state="running";destination={};
  nodes=[];sources=[];
  constructor(){super();contexts++;}
  node(fields){const n=Object.assign(new MixerNode(),fields);this.nodes.push(n);return n;}
  createGain(){return this.node({gain:new Param()});}
  createBiquadFilter(){return this.node({frequency:new Param(),Q:new Param()});}
  createBuffer(channels,length,rate){return {duration:length/rate,getChannelData:()=>new Float32Array(length)};}
  createBufferSource(){
    const source=this.node({playbackRate:new Param(),
      start(now,offset){assert.ok(!this.started&&this.loop&&offset>=0&&offset<this.buffer.duration);this.started=true;},
      stop(){assert.ok(this.started&&!this.stopped);this.stopped=true;}
    });
    this.sources.push(source);return source;
  }
}
globalThis.window={AudioContext:Context};
const s=makeSound(),car={kind:"car",drift:.45};
const active=()=>s.skid(car,12);
active();
assert.equal(contexts,0,"no context created before the player enables audio");
const ctx=s.wake(),master=s.output;
assert.equal(master.outputs[0],ctx.destination);
for(const [ride,speed] of [[null,18],[car,0],[car,NaN],[car,1.65],[{kind:"car"},20],
  [{...car,drift:Infinity},18],[{...car,drift:.01},22],[{...car,kind:"bike"},22]])s.skid(ride,speed);
assert.equal(ctx.sources.length,0);
for(let i=0;i<120;i++){ctx.currentTime=i/120;active();}
assert.equal(ctx.sources.length,1);
const source=ctx.sources[0];
const [road,tire]=[...source.outputs].sort((a,b)=>a.Q.value-b.Q.value);
assert.equal(road.type,"bandpass");assert.equal(tire.type,"bandpass");
assert.ok(road.Q.value<2&&tire.Q.value>8);
const scrub=road.outputs[0],squeal=tire.outputs[0];
assert.equal(scrub.outputs[0],master);assert.equal(squeal.outputs[0],master);
assert.ok(squeal.gain.updates>=20&&squeal.gain.updates<=31,"limit audio scheduling at high FPS");
const pitch=tire.frequency.value,gain=squeal.gain.value,friction=scrub.gain.value;
ctx.currentTime=1.2;s.skid({...car,drift:1},34);
assert.ok(tire.frequency.value>pitch&&squeal.gain.value>gain&&scrub.gain.value>friction);
s.skid(car,0);
assert.equal(squeal.gain.value,0);assert.equal(scrub.gain.value,0);
active();
assert.ok(squeal.gain.value>0);
await wait(250);
assert.equal(ctx.sources.length,1);
assert.ok(!source.stopped,"quick direction reversal must cancel the pending stop");
s.skid(null);s.skid(null);
await wait(250);
assert.ok(source.stopped&&ctx.nodes.every(n=>n===master||n.disconnected));
function verifyInterruption(stop,resume){
  active();const current=ctx.sources.at(-1),count=ctx.sources.length;
  assert.ok(!current.stopped);stop();
  assert.ok(current.stopped);
  active();assert.equal(ctx.sources.length,count);
  resume();
}
verifyInterruption(()=>s.setVolume(0),()=>s.setVolume(42));
assert.equal(master.gain.value,.42);
function hide(hidden){document.hidden=hidden;document.dispatchEvent(new Event("visibilitychange"));}
verifyInterruption(()=>hide(true),()=>hide(false));
function state(value){ctx.state=value;ctx.dispatchEvent(new Event("statechange"));}
verifyInterruption(()=>state("suspended"),()=>state("running"));
active();page.dispatchEvent(new Event("pagehide"));
assert.equal(ctx.sources.filter(n=>!n.stopped).length,0);
assert.equal(contexts,1);
console.log("Daegu skid mixer passed: pitch, gain, shared voice, release, mute and visibility.");
