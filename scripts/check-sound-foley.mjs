// 합성 효과음(public/sound-foley.js): 발소리·버스·종·북·물·갈매기·귀뚜라미·비.
// 들어 볼 수 없는 곳에서도 돌릴 수 있게 숫자로 확인한다. 모든 소리를 구워서
// 값이 깨지지 않았는지, 시작과 끝이 딸깍거리지 않는지, 반복 구간이 이음매 없이
// 이어지는지, 변주가 정말 서로 다른지, 표면마다 음색이 기대한 순서인지,
// 게임에서 들리는 크기가 예전 소리와 비슷한지 본다. 이어서 아바타 모델이 알리는
// 발 디딤 신호가 발이 닿는 프레임과 맞는지(three 가 있을 때), public/walk.js 가 그
// 신호를 걸음 소리로 옮기는 규칙이 뜻대로인지, 가짜 AudioContext 로 public/sound.js 의
// 배선이 새지 않고 제때 예약되는지도 본다.
//   node scripts/check-sound-foley.mjs           검증과 표
//   node scripts/check-sound-foley.mjs --wav     .captures/sound/ 에 WAV 와 들어 보는 순서(tour)도 쓴다
import assert from "node:assert/strict";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {FOLEY_RATE,bakeFoley,bellNotes,busCues,busLoad,busVoice,foleyLevels,foleyNames,foleyStages,foleyTake,foleyTakes,
  isFoleyLoop,stepModes,stepSurfaces,stepTake} from "../public/sound-foley.js";

const rate=FOLEY_RATE,db=x=>20*Math.log10(Math.max(1e-9,x)),fraction=x=>Math.max(0,Math.min(1,x));
let seed=20261224;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);

// ── 분석 도구 ─────────────────────────────────────────────────────────────
function fft(re,im){
  const n=re.length;
  for(let i=1,j=0;i<n;i++){
    let bit=n>>1;
    for(;j&bit;bit>>=1)j^=bit;
    j^=bit;
    if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}
  }
  for(let size=2;size<=n;size<<=1){
    const half=size>>1,step=-2*Math.PI/size;
    for(let start=0;start<n;start+=size)for(let k=0;k<half;k++){
      const c=Math.cos(step*k),s=Math.sin(step*k),a=start+k,b=a+half;
      const x=re[b]*c-im[b]*s,y=re[b]*s+im[b]*c;
      re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y;
    }
  }
}
// 귀의 감도(A 가중)를 주파수별 진폭 배율로.
function aWeight(f){
  const f2=f*f;
  return 1.2589*12194**2*f2*f2/((f2+20.6**2)*Math.sqrt((f2+107.7**2)*(f2+737.9**2))*(f2+12194**2));
}
// 한 구간의 스펙트럼. 무게중심은 진폭 기준, share 는 에너지 비율, peak 는 가장 센 주파수.
function spectrum(data,sampleRate=rate,from=0,to=data.length){
  let size=1;while(size<to-from)size<<=1;
  const re=new Float64Array(size),im=new Float64Array(size);
  for(let i=Math.max(0,from);i<Math.min(to,data.length);i++)re[i-from]=data[i];
  fft(re,im);
  const half=size>>1,power=new Float64Array(half),hz=sampleRate/size;
  let weighted=0,total=0,energy=0;
  for(let k=1;k<half;k++){
    power[k]=re[k]*re[k]+im[k]*im[k];
    const magnitude=Math.sqrt(power[k]);
    weighted+=k*hz*magnitude;total+=magnitude;energy+=power[k];
  }
  const span=(low,high)=>[Math.max(1,Math.ceil(low/hz)),Math.min(half,Math.ceil(high/hz))];
  return {
    centroid:weighted/(total||1),energy:2*energy/size,
    share(low,high){const [a,b]=span(low,high);let sum=0;for(let k=a;k<b;k++)sum+=power[k];return sum/(energy||1);},
    peak(low,high){const [a,b]=span(low,high);let best=a;for(let k=a;k<b;k++)if(power[k]>power[best])best=k;return best*hz;}
  };
}
// A 가중을 거친 파형(꼬리까지 담도록 조금 길다).
function weigh(data,sampleRate=rate){
  let size=1;while(size<data.length+sampleRate*.05)size<<=1;
  const re=new Float64Array(size),im=new Float64Array(size);
  re.set(data);fft(re,im);
  for(let k=0;k<=size/2;k++){
    const w=aWeight(k*sampleRate/size);
    re[k]*=w;im[k]*=-w;
    if(k&&k<size/2){re[size-k]*=w;im[size-k]*=-w;}
  }
  fft(re,im);
  for(let k=0;k<size;k++)re[k]/=size;
  return re;
}
// 소음계의 "빠름"(125ms) 응답으로 본 가장 큰 순간(LAFmax). 짧은 소리는 에너지로,
// 긴 소리는 세기로 재는 귀의 성질과 같아서 길이가 다른 소리끼리도 견줄 수 있다.
function fastLevel(data,gain=1,sampleRate=rate){
  const heard=weigh(data,sampleRate),k=1-Math.exp(-1/(.125*sampleRate));
  let level=0,top=0;
  for(let i=0;i<heard.length;i++){level+=(heard[i]*heard[i]-level)*k;if(level>top)top=level;}
  return 10*Math.log10(Math.max(1e-12,top*gain*gain));
}
// 이어지는 소리의 평균 세기(LAeq)와 한 번 울리는 소리의 노출량.
function meanLevel(data,gain=1,sampleRate=rate){
  const heard=weigh(data,sampleRate);
  let sum=0;for(const v of heard)sum+=v*v;
  return 10*Math.log10(Math.max(1e-12,sum/data.length*gain*gain));
}
const exposure=(data,gain=1,sampleRate=rate)=>meanLevel(data,gain,sampleRate)+10*Math.log10(data.length/sampleRate);
const stats=data=>{
  let peak=0,sum=0,square=0,fourth=0,finite=true;
  for(const v of data){if(!Number.isFinite(v))finite=false;peak=Math.max(peak,Math.abs(v));sum+=v;square+=v*v;fourth+=v**4;}
  const n=data.length;
  return {peak,mean:sum/n,rms:Math.sqrt(square/n),kurtosis:fourth/n/(square/n)**2,finite};
};
function correlation(a,b){
  const n=Math.min(a.length,b.length);
  let best=0;
  // 몇 밀리초 어긋난 같은 소리도 같은 것으로 본다.
  for(let shift=-48;shift<=48;shift+=4){
    let ab=0,aa=0,bb=0;
    for(let i=Math.max(0,-shift);i<n-Math.max(0,shift);i++){ab+=a[i]*b[i+shift];aa+=a[i]*a[i];bb+=b[i+shift]*b[i+shift];}
    best=Math.max(best,Math.abs(ab)/Math.sqrt(aa*bb||1));
  }
  return best;
}
const sorted=values=>Float64Array.from(values).sort();
const quantile=(ordered,q)=>ordered[Math.min(ordered.length-1,Math.floor(q*ordered.length))];
const mean=values=>values.reduce((sum,v)=>sum+v,0)/values.length;

// ── 굽기 ──────────────────────────────────────────────────────────────────
// 세 번 굽는다. 첫 번째는 브라우저가 처음 만날 때처럼 느리고(JIT 예열 전), 나머지 두 번으로
// 단계마다 걸린 시간을 잰다(다른 일에 밀려 한 번 늦은 것은 세지 않도록 빠른 쪽을 쓴다).
// 같은 이름은 구울 때마다 같은 표본이 나와야 한다.
const baked=new Map(),timing=new Map(),cold=new Map();
for(const pass of [0,1,2])for(const name of foleyNames){
  const stages=foleyStages(name);
  let slowest=0,total=0,count=0;
  for(;;){
    const started=performance.now(),stage=stages.next(),ms=performance.now()-started;
    slowest=Math.max(slowest,ms);total+=ms;count++;
    if(!stage.done)continue;
    if(pass===0){baked.set(name,stage.value);cold.set(name,total);}
    else{
      const first=baked.get(name);
      assert.equal(stage.value.length,first.length,name+": 구울 때마다 길이가 같아야 함");
      for(let i=0;i<first.length;i++)if(first[i]!==stage.value[i])assert.fail(name+": 같은 이름이 다른 표본으로 구워짐("+i+")");
      const quicker=timing.get(name);
      timing.set(name,quicker?{slowest:Math.min(quicker.slowest,slowest),total:Math.min(quicker.total,total),count}:{slowest,total,count});
    }
    break;
  }
}
assert.deepEqual(bakeFoley("step/stone/walk0"),baked.get("step/stone/walk0"),"bakeFoley 와 단계별 굽기가 같아야 함");
assert.throws(()=>bakeFoley("step/lava/walk0"),RangeError);
const groups=new Map();
for(const name of foleyNames){
  const key=name.replace(/\d+$/,"");
  groups.set(key,[...(groups.get(key)??[]),name]);
}
const stepNames=(surface,mode="walk")=>groups.get("step/"+surface+"/"+mode);
const takes=key=>groups.get(key).map(name=>baked.get(name));

// ── 예전 소리(비교 기준): sound.js 가 쓰던 잡음 한 줄·음 한 줄을 그대로 흉내 낸다 ──
const oldRate=48000;
function biquad(data,type,hz,q){
  const w=2*Math.PI*hz/oldRate,cos=Math.cos(w),sin=Math.sin(w);
  let b0,b1,b2,a0,a1,a2;
  if(type==="bandpass"){const alpha=sin/(2*q);b0=alpha;b1=0;b2=-alpha;a0=1+alpha;a1=-2*cos;a2=1-alpha;}
  else{
    const alpha=sin/(2*10**(q/20));a0=1+alpha;a1=-2*cos;a2=1-alpha;
    if(type==="lowpass"){b0=(1-cos)/2;b1=1-cos;b2=b0;}else{b0=(1+cos)/2;b1=-(1+cos);b2=b0;}
  }
  const out=new Float32Array(data.length);
  let x1=0,x2=0,y1=0,y2=0;
  for(let i=0;i<data.length;i++){
    const x=data[i],y=(b0*x+b1*x1+b2*x2-a1*y1-a2*y2)/a0;
    x2=x1;x1=x;y2=y1;y1=y;out[i]=y;
  }
  return out;
}
const shaped=(t,gain,attack,decay)=>t<0?0:t<attack?gain*t/attack:t<attack+decay?gain*(.0001/gain)**((t-attack)/decay):0;
function oldBurst(out,{type="lowpass",frequency=900,q=1,gain=.2,attack=.004,decay=.09,rate:speed=1,delay=0}){
  const n=Math.ceil((attack+decay+.05)*oldRate),source=new Float32Array(n);
  let held=0,next=0,position=0;
  for(let i=0;i<n;i++){
    // 재생 속도가 느리면 같은 잡음 표본을 늘여서 쓴다.
    for(position+=speed;position>=1;position--){held=next;next=rand()*2-1;}
    source[i]=held+(next-held)*position;
  }
  const filtered=biquad(source,type,frequency,q),start=Math.round(delay*oldRate);
  for(let i=0;i<n&&start+i<out.length;i++)out[start+i]+=filtered[i]*shaped(i/oldRate,gain,attack,decay);
}
function oldTone(out,from,to,{gain=.12,attack=.01,decay=.25,type="sine",delay=0}={}){
  const n=Math.ceil((attack+decay+.05)*oldRate),start=Math.round(delay*oldRate);
  let phase=0;
  for(let i=0;i<n&&start+i<out.length;i++){
    const t=i/oldRate,hz=from*(to/from)**Math.min(1,t/(attack+decay));
    phase+=hz/oldRate;
    const wave=type==="triangle"?1-4*Math.abs((phase+.25)%1-.5):Math.sin(2*Math.PI*phase);
    out[start+i]+=wave*shaped(t,gain,attack,decay);
  }
}
const old=(seconds,draw)=>{const out=new Float32Array(Math.ceil(seconds*oldRate));draw(out);return out;};
const oldNoise=(seconds,hz,gain)=>biquad(new Float32Array(oldRate*seconds).map(()=>rand()*2-1),"lowpass",hz,.32).map(v=>v*gain);
const legacy={
  step:old(.2,o=>oldBurst(o,{type:"bandpass",frequency:1500,q:.9,gain:.075,decay:.05})),
  wood:old(.2,o=>oldBurst(o,{frequency:380,gain:.17,decay:.07})),
  snow:old(.3,o=>{oldBurst(o,{type:"bandpass",frequency:890,q:.74,gain:.073,attack:.019,decay:.14,rate:.73});
    oldBurst(o,{type:"highpass",frequency:2650,gain:.016,decay:.092,delay:.025});}),
  wet:old(.25,o=>{oldBurst(o,{frequency:580,gain:.099,decay:.078});
    oldBurst(o,{type:"bandpass",frequency:2190,q:1.1,gain:.046,decay:.083,delay:.029});}),
  splash:old(.3,o=>{oldBurst(o,{type:"bandpass",frequency:1750,q:.8,gain:.085,attack:.006,decay:.15,rate:.9});
    oldBurst(o,{type:"lowpass",frequency:420,gain:.05,decay:.11,rate:.5});}),
  drum:old(.5,o=>oldBurst(o,{frequency:150,gain:.5,decay:.36,rate:.35})),
  gull:old(.85,o=>{oldTone(o,950,1580,{gain:.045,attack:.045,decay:.18,type:"triangle"});
    oldTone(o,1520,780,{gain:.045*.83,attack:.025,decay:.28,delay:.14,type:"triangle"});
    oldTone(o,1340,930,{gain:.045*.46,attack:.028,decay:.20,delay:.52,type:"triangle"});}),
  cricket:old(.3,o=>{for(let i=0;i<4;i++)oldTone(o,4300,4250,{gain:.016,attack:.004,decay:.03,delay:i*.055,type:"triangle"});}),
  chime:old(.9,o=>[784,988].forEach((pitch,i)=>oldTone(o,pitch,pitch,{gain:.1,decay:.5,delay:i*.26}))),
  rain:oldNoise(2,3600,.095),rainCover:oldNoise(2,760,.036)
};
// 예전 버스: 삼각파 둘과 잡음 한 줄을 낮은 통과 필터에 넣었다.
function oldBus(speed,inside=false){
  const n=oldRate*2,mixed=new Float32Array(n),pitch=43+speed*43;
  const tyres=biquad(new Float32Array(n).map(()=>rand()*2-1),"bandpass",135+speed*450,.78);
  for(let i=0;i<n;i++){
    const t=i/oldRate,tri=hz=>1-4*Math.abs((hz*t+.25)%1-.5);
    mixed[i]=tri(pitch)+.13*tri(pitch*2.07)+(.075+speed*.24)*tyres[i];
  }
  const out=biquad(mixed,"lowpass",inside?155+speed*115:265+speed*350,.56),volume=(inside?.085:.115)*(.68+speed*.32);
  return out.map(v=>v*volume);
}
legacy.busIdle=oldBus(0);legacy.busCruise=oldBus(10.6/13);legacy.busCabin=oldBus(10.6/13,true);

// ── 게임이 섞는 방식 그대로: 발소리 순서와 버스 한 대 ─────────────────────────
function resample(data,speed){
  const out=new Float32Array(Math.floor((data.length-1)/speed));
  for(let i=0;i<out.length;i++){
    const at=i*speed,index=Math.floor(at),part=at-index;
    out[i]=data[index]+(data[index+1]-data[index])*part;
  }
  return out;
}
function place(out,data,at,gain){
  const start=Math.round(at*rate);
  for(let i=0;i<data.length&&start+i<out.length;i++)out[start+i]+=gain*data[i];
}
// 표면마다 여덟 걸음. 걷기는 0.36초, 달리기는 0.237초에 한 걸음(아바타의 실제 보폭 주기).
function stepTour(running){
  const memory={},shots=[];
  let t=.25;
  for(const surface of stepSurfaces){
    for(let i=0;i<8;i++,t+=running?.237:.36)shots.push({...stepTake(memory,surface,{running,foot:i&1},rand),at:t});
    if(running){t+=.3;shots.push({...stepTake(memory,surface,{landing:.6},rand),at:t});t+=.2;}
    t+=.55;
  }
  const out=new Float32Array(Math.ceil(t*rate));
  for(const shot of shots)place(out,resample(baked.get(shot.name),shot.rate),shot.at,shot.gain);
  return out;
}
// 버스 한 대를 sound.js 의 bus() 와 같은 순서로 굴린다. 조종값은 게임처럼 125ms 마다
// 바뀌고, setTargetAtTime 과 같은 지수 곡선으로 따라간다(시간 상수도 sound.js 와 같게).
function renderBus(seconds,look){
  const n=Math.round(seconds*rate),out=new Float32Array(n),motor=baked.get("bus/engine"),road=baked.get("bus/road");
  const track={},shots=[],now={rate:1,engine:.66,road:0,roadRate:.78,cutoff:900,volume:0},goal={...now};
  const ease={rate:.14,engine:.12,road:.16,roadRate:.2,cutoff:.19,volume:.11},keys=Object.keys(ease);
  const pull=keys.map(key=>1-Math.exp(-1/(ease[key]*rate))),every=Math.round(.125*rate);
  const read=(loop,at)=>{const index=Math.floor(at),part=at-index;return loop[index]+(loop[(index+1)%loop.length]-loop[index])*part;};
  let motorAt=0,roadAt=0,s1=0,s2=0,a1=0,a2=0,a3=0;
  for(let i=0;i<n;i++){
    if(i%every===0){
      const t=i/rate,source=look(t),inside=Boolean(source?.inside);
      const proximity=!source?0:inside?1:fraction(1-source.distance/62)**1.75;
      if(proximity<.004)goal.volume=0;
      else{
        const moving=Boolean(source.moving),speed=moving?Math.max(0,source.speed??8):0;
        Object.assign(goal,busVoice({speed,moving,inside,proximity,load:busLoad(track,speed,moving,t)}));
        for(const cue of busCues(track,{id:source.id,moving,speed,remaining:source.remaining,proximity,inside},t))
          shots.push({...cue,at:t+cue.delay});
      }
    }
    for(let k=0;k<keys.length;k++)now[keys[k]]+=(goal[keys[k]]-now[keys[k]])*pull[k];
    if(!(i&31)){const g=Math.tan(Math.PI*Math.min(now.cutoff,rate*.45)/rate);a1=1/(1+g*(g+Math.SQRT2));a2=g*a1;a3=g*a2;}
    const x=now.engine*read(motor,motorAt)+now.road*read(road,roadAt),v3=x-s2,v1=a1*s1+a2*v3,v2=s2+a2*s1+a3*v3;
    s1=2*v1-s1;s2=2*v2-s2;
    motorAt=(motorAt+now.rate)%motor.length;roadAt=(roadAt+now.roadRate)%road.length;
    out[i]=v2*now.volume;
  }
  for(const shot of shots)place(out,baked.get(shot.name),shot.at,shot.gain);
  return {out,shots};
}
// 정류장 4m 옆에 서서(또는 타고서) 듣는 한 번의 정차: 시속 38km 로 다가와 멈추고,
// 문을 열고 6초 쉬었다가 문을 닫고 떠난다. 가감속은 서울 버스의 실제 값(2.6m/s²).
function busVisit(inside){
  const v=10.6,a=2.6,ramp=v/a,stopAt=5+ramp,goAt=stopAt+6,cruiseAt=goAt+ramp,seconds=cruiseAt+4.5;
  const along=t=>t<5?-v*ramp/2-v*(5-t):t<stopAt?-a*(stopAt-t)**2/2:t<goAt?0:t<cruiseAt?a*(t-goAt)**2/2:v*ramp/2+v*(t-cruiseAt);
  const look=t=>{
    // walk.js 처럼 0.15초 앞의 위치로 속도를 어림한다.
    const moving=t<stopAt||t>=goAt,spot=along(t),speed=moving?Math.abs(along(t+.15)-spot)/.15:0;
    return {id:1,inside,moving,speed,distance:inside?0:Math.hypot(spot,4),remaining:moving?null:(goAt-t)*1000,pan:0};
  };
  return {...renderBus(seconds,look),stopAt,goAt,seconds};
}
const steady=(source,from=3,to=6)=>renderBus(to,()=>source).out.subarray(from*rate,to*rate);
const busNow={
  idle:steady({id:1,moving:false,speed:0,distance:0}),
  cruise:steady({id:1,moving:true,speed:10.6,distance:0}),
  cabin:steady({id:1,moving:true,speed:10.6,inside:true}),
  far:steady({id:1,moving:true,speed:10.6,distance:35})
};

// ── 검증 ──────────────────────────────────────────────────────────────────
const lengths={step:[.12,.6],"bus/engine":[2,4],"bus/road":[2,4],"bus/brake":[.5,1.2],"bus/door":[.5,1.2],bell:[1,2.5],
  drum:[.6,1.5],splash:[.25,.8],gull:[.4,1.2],cricket:[.8,2.6],rain:[3,6]};
for(const [name,data] of baked){
  const s=stats(data),seconds=data.length/rate,[low,high]=lengths[Object.keys(lengths).find(key=>name.startsWith(key))];
  assert.ok(s.finite,name+": 값이 깨짐");
  assert.ok(s.peak<=.9&&s.peak>.15,name+": 최대값 "+s.peak.toFixed(3));
  assert.ok(Math.abs(s.mean)<.01,name+": 평균이 0 에서 벗어남 "+s.mean.toFixed(4));
  assert.ok(seconds>=low&&seconds<=high,name+": 길이 "+seconds.toFixed(2)+"초");
  if(isFoleyLoop(name)){
    // 이음매: 끝에서 처음으로 넘어가는 한 걸음이 보통의 걸음보다 크지 않고, 꺾임도 없으며,
    // 이음매에 걸친 40ms 의 세기가 다른 곳의 세기 범위 안에 있어야 한다.
    const n=data.length,steps=[],bends=[],levels=[],span=Math.round(rate*.04),hop=Math.round(rate*.01);
    for(let i=1;i<n-1;i++){steps.push(Math.abs(data[i+1]-data[i]));bends.push(Math.abs(data[i+1]-2*data[i]+data[i-1]));}
    const wrap=Math.abs(data[0]-data[n-1]);
    const bend=Math.max(Math.abs(data[1]-2*data[0]+data[n-1]),Math.abs(data[0]-2*data[n-1]+data[n-2]));
    assert.ok(wrap<=quantile(sorted(steps),.99),name+": 이음매에서 값이 뜀 "+wrap.toFixed(4));
    assert.ok(bend<=quantile(sorted(bends),.995),name+": 이음매에서 꺾임 "+bend.toFixed(4));
    const level=start=>{let sum=0;for(let i=0;i<span;i++)sum+=data[(start+i+n)%n]**2;return 10*Math.log10(sum/span);};
    for(let start=span;start+span<n-span;start+=hop)levels.push(level(start));
    const ordered=sorted(levels),seam=level(-span/2);
    assert.ok(seam>=quantile(ordered,.02)-1&&seam<=quantile(ordered,.98)+1,name+": 이음매의 세기가 튐 "+seam.toFixed(1)+"dB");
  }else{
    assert.ok(Math.abs(data[0])<.002&&Math.abs(data.at(-1))<.002,name+": 시작과 끝이 0 이어야 함");
    // 두드리는 소리는 1ms 안에 솟아도 되지만, 첫 표본부터 값이 뛰거나 끝이 잘려서는 안 된다.
    assert.ok(stats(data.subarray(0,3)).peak<.01&&stats(data.subarray(-48)).peak<.02,name+": 시작이나 끝이 갑작스러움");
  }
}
// 변주는 서로 달라야 한다.
let closest=0;
for(const names of groups.values())for(let a=0;a<names.length;a++)for(let b=a+1;b<names.length;b++){
  const match=correlation(baked.get(names[a]),baked.get(names[b]));
  closest=Math.max(closest,match);
  assert.ok(match<.9,names[a]+" 와 "+names[b]+" 가 거의 같은 소리 "+match.toFixed(2));
}
for(const surface of stepSurfaces)for(const [mode,{takes:count}] of Object.entries(stepModes))
  assert.equal(groups.get("step/"+surface+"/"+mode)?.length,count,surface+" "+mode+" 변주 수");
assert.ok(stepModes.walk.takes>=4&&stepModes.walk.takes<=6,"걷는 발소리는 표면마다 4~6가지");

// 표면의 음색: 걷는 변주들의 평균으로 견준다.
const tone={};
for(const surface of stepSurfaces){
  const parts=takes("step/"+surface+"/walk").map(data=>{
    const all=spectrum(data),late=spectrum(data,rate,Math.round(rate*.09));
    return {centroid:all.centroid,low:all.share(0,150),lowMid:all.share(150,500),top:all.share(4000,rate),
      tail:late.energy*late.share(2000,rate)};
  });
  tone[surface]=Object.fromEntries(Object.keys(parts[0]).map(key=>[key,mean(parts.map(part=>part[key]))]));
}
const others=(surface,list=stepSurfaces)=>list.filter(name=>name!==surface);
for(const dull of ["sand","grass","snow","asphalt","earth"])
  assert.ok(tone[dull].centroid<tone.stone.centroid,dull+" 는 돌길보다 어두워야 함");
for(const surface of others("wood"))assert.ok(tone.wood.lowMid>tone[surface].lowMid+.2,"나무 바닥의 낮은 울림이 가장 커야 함("+surface+")");
for(const surface of others("water"))assert.ok(tone.water.tail>tone[surface].tail,"물의 꼬리가 가장 밝아야 함("+surface+")");
const dry=["stone","asphalt","grass","earth","gravel","sand","wood","floor","snow"];
for(const surface of others("gravel",dry))assert.ok(tone.gravel.top>tone[surface].top,"자갈의 알갱이 소리가 가장 밝아야 함("+surface+")");
assert.ok(tone.wet.top>tone.stone.top,"젖은 길은 마른 돌길보다 물기가 더해져야 함");
for(const surface of stepSurfaces){
  // 달리는 걸음은 더 짧고 밝으며, 착지는 두 발이라 더 길다.
  // 밝기는 쿵 소리를 뺀 나머지(300Hz 위)에서 2kHz 위가 차지하는 몫으로 본다.
  const part=mode=>mean(takes("step/"+surface+"/"+mode).map(data=>{const all=spectrum(data);return all.share(2000,rate)/all.share(300,rate);}));
  const seconds=mode=>baked.get("step/"+surface+"/"+mode+"0").length/rate;
  assert.ok(seconds("run")<seconds("walk")&&seconds("land")>seconds("walk"),surface+": 달리기는 짧고 착지는 길어야 함");
  assert.ok(part("run")>part("walk"),surface+": 달리는 걸음이 더 밝아야 함 "+part("walk").toFixed(2)+" → "+part("run").toFixed(2));
  if(process.argv.includes("--tone"))console.log(surface.padEnd(8),"밝기 걷기",part("walk").toFixed(2),"달리기",part("run").toFixed(2),"착지",part("land").toFixed(2),
    "| 중심",tone[surface].centroid.toFixed(0),"낮은울림",tone[surface].lowMid.toFixed(2),">4k",tone[surface].top.toFixed(3),"꼬리",(tone[surface].tail*1e6).toFixed(1));
  // 구울 때 귀에 들리는 크기를 맞춰 두었으므로 변주끼리 크기가 고르다.
  const loud=["walk","run","land"].flatMap(mode=>takes("step/"+surface+"/"+mode).map(data=>exposure(data)));
  assert.ok(Math.max(...loud)-Math.min(...loud)<4,surface+": 변주끼리 크기 차 "+(Math.max(...loud)-Math.min(...loud)).toFixed(1)+"dB");
}

// 어느 변주를 틀지: 같은 것을 연달아 쓰지 않고, 속도 ±6%·세기 ±15%·좌우 ±0.06.
for(const options of [{},{running:true},{landing:.6}]){
  const memory={};
  let last=null;
  for(let i=0;i<600;i++){
    const take=stepTake(memory,"gravel",{...options,foot:i&1},rand);
    assert.notEqual(take.name,last,"같은 변주를 연달아 틀면 안 됨");
    assert.ok(baked.has(take.name),take.name);
    assert.ok(take.rate>=.94&&take.rate<=1.06,"재생 속도 "+take.rate);
    const force=options.landing?foleyLevels.land*(.75+.5*.6):options.running?foleyLevels.run:1,part=take.gain/foleyLevels.step.gravel/force;
    assert.ok(part>=.85-1e-9&&part<=1.15+1e-9,"세기 "+part);
    assert.equal(take.pan,options.landing?0:i&1?-.06:.06);
    last=take.name;
  }
}
assert.equal(stepTake({},"lava",{},rand).name.split("/")[1],"stone","모르는 표면은 돌길로");
{const memory={};let last=-1;for(let i=0;i<200;i++){const take=foleyTake(memory,"gull",foleyTakes.gull,rand);assert.notEqual(take,last);last=take;}}

// 버스 엔진: 6기통이 한 바퀴(크랭크 두 번)에 여섯 번 터지고, 기통마다 세기가 달라
// 한 바퀴 주기가 폭발 주기보다 더 뚜렷하게 되풀이된다.
{
  const data=baked.get("bus/engine"),turn=Math.round(rate*.1846),firing=6*rate/turn;
  assert.equal(data.length%turn,0,"엔진 반복 구간은 온전한 바퀴 수여야 함");
  assert.ok(firing>30&&firing<35,"공회전 폭발 주파수 "+firing.toFixed(1)+"Hz");
  const repeat=lag=>{let ab=0,aa=0;for(let i=0;i<data.length;i++){ab+=data[i]*data[(i+lag)%data.length];aa+=data[i]*data[i];}return ab/aa;};
  const cycle=repeat(turn),bang=repeat(Math.round(turn/6)),between=repeat(Math.round(turn/12));
  assert.ok(cycle>.6,"엔진 한 바퀴가 되풀이되어야 함 "+cycle.toFixed(2));
  assert.ok(bang>between+.2&&cycle>bang+.03,"폭발 주기와 기통 차이가 들려야 함 "+[between,bang,cycle].map(v=>v.toFixed(2)));
  const all=spectrum(data);
  assert.ok(all.share(0,300)>.6&&all.share(800,5000)>.002,"엔진은 낮은 울림 위에 달그락거림이 얹혀야 함");
}
// 엔진 회전·도로 소음·실내외 차이.
{
  const idle=busVoice({}),cruise=busVoice({speed:10.6,moving:true}),cabin=busVoice({speed:10.6,moving:true,inside:true});
  assert.ok(Math.abs(idle.rate-1)<.06&&idle.road===0,"공회전은 제 속도로, 도로 소음 없이");
  assert.ok(cruise.rate>1.45&&cruise.rate<1.85,"달릴 때 회전 "+cruise.rate.toFixed(2));
  for(let v=0,last=-1;v<=14;v+=.5){const road=busVoice({speed:v,moving:true}).road;assert.ok(road>=last,"도로 소음은 속도와 함께 커져야 함");last=road;}
  const pull=v=>busVoice({speed:v,moving:true,load:1}).rate;
  assert.ok(pull(3.5)>pull(3.7)+.2&&pull(7.5)>pull(7.7)+.2&&pull(2)>busVoice({speed:2,moving:true}).rate,"가속할 때는 단마다 회전이 올랐다 떨어져야 함");
  assert.ok(cabin.cutoff<cruise.cutoff/3&&cabin.volume<cruise.volume,"실내는 훨씬 먹먹하고 조금 작아야 함");
  assert.ok(busVoice({speed:10.6,moving:true,proximity:.1}).cutoff<cruise.cutoff/2,"먼 버스는 먹먹해야 함");
  const far=spectrum(busNow.far),near=spectrum(busNow.cruise),inside=spectrum(busNow.cabin);
  assert.ok(inside.share(1000,rate)<near.share(1000,rate)/4,"실내에서는 높은 소리가 크게 줄어야 함");
  assert.ok(stats(busNow.cabin).rms<stats(busNow.cruise).rms*1.6&&meanLevel(busNow.cabin)<meanLevel(busNow.cruise)-3,"실내가 바깥보다 크면 안 됨");
  assert.ok(stats(busNow.far).rms<stats(busNow.cruise).rms*.3&&far.centroid<near.centroid,"멀수록 작고 어두워야 함");
  assert.ok(meanLevel(busNow.cruise)>meanLevel(busNow.idle)+3,"달리는 버스가 서 있는 버스보다 커야 함");
  // 가속 부하: 출발하면 곧 차오르고, 정속이 되면 빠진다.
  const track={};
  let load=0,t=0;
  for(let v=0;v<10.6;v+=2.6*.125,t+=.125)load=busLoad(track,v,true,t);
  assert.ok(load>.85,"가속 중 부하 "+load.toFixed(2));
  for(let i=0;i<12;i++,t+=.125)load=busLoad(track,10.6,true,t);
  assert.ok(load<.1,"정속 부하 "+load.toFixed(2));
  for(let v=10.6;v>0;v-=2.6*.125,t+=.125)assert.ok(busLoad(track,v,true,t)<.1,"감속 중에는 부하가 없어야 함");
}
// 정차·출발 신호: 한 번의 정차에 에어 브레이크 한 번, 문 열림 한 번, 문 닫힘 한 번.
{
  const visit=busVisit(false),names=visit.shots.map(shot=>shot.name);
  assert.deepEqual(names,["bus/brake","bus/door-open","bus/door-close"],"정차 한 번의 신호 "+names);
  const [brake,open,close]=visit.shots;
  assert.ok(Math.abs(brake.at-visit.stopAt)<.3&&open.at>=brake.at&&open.at-visit.stopAt<.4,"멈추자마자 브레이크, 이어서 문");
  // 문짝은 출발 0.7초 전부터 닫힌다(sejong-bus-model.js). 닫히는 소리의 쿵은 0.66초 지점.
  assert.ok(Math.abs(close.at-(visit.goAt-.7))<.02,"문 닫힘은 출발 0.7초 전 "+(visit.goAt-close.at).toFixed(2));
  assert.deepEqual(busVisit(true).shots.map(shot=>shot.name),names,"타고 있어도 같은 순서");
  // 통신이 흔들려 0.1초마다 멈춤/출발이 뒤집혀도 1.2초에 한 번보다 자주 울리지 않는다.
  const track={},heard=[];
  for(let i=0;i<100;i++)for(const cue of busCues(track,{id:3,moving:i%2===0,speed:i%2?0:6,remaining:5000,proximity:1},i*.1))heard.push({...cue,at:i*.1});
  for(const name of ["bus/brake","bus/door-open","bus/door-close"]){
    const times=heard.filter(cue=>cue.name===name).map(cue=>cue.at);
    for(let i=1;i<times.length;i++)assert.ok(times[i]-times[i-1]>=1.2-1e-9,name+" 가 "+(times[i]-times[i-1]).toFixed(2)+"초 만에 다시 울림");
    assert.ok(times.length<=9,name+" "+times.length+"번");
  }
  // 가장 가까운 버스가 바뀌거나, 한동안 안 들리다 다시 들릴 때는 신호가 없다.
  const swap={};
  assert.equal(busCues(swap,{id:1,moving:true,speed:8,proximity:1},0).length,0);
  assert.equal(busCues(swap,{id:2,moving:false,speed:0,remaining:8000,proximity:1},.125).length,0,"다른 버스로 바뀐 것은 정차가 아님");
  assert.equal(busCues(swap,{id:2,moving:true,speed:1,proximity:1},5).length,0,"오래 못 본 버스의 변화는 신호가 아님");
  // 건널목 앞에서 잠깐 서는 것은 브레이크 소리만.
  const halt={},cues=[];
  for(let i=0;i<40;i++)cues.push(...busCues(halt,{id:1,moving:true,speed:i<8?6:i<24?0:5,proximity:1},i*.125));
  assert.deepEqual(cues.map(cue=>cue.name),["bus/brake"],"길 위에서 멈출 때");
  // 들리지 않을 만큼 멀면 울리지 않는다.
  const quiet={};
  busCues(quiet,{id:1,moving:true,speed:8,proximity:.01},0);
  assert.equal(busCues(quiet,{id:1,moving:false,speed:0,remaining:9000,proximity:.01},2).length,0,"먼 버스의 문 소리");
}
// 종: 음은 그대로, 배음이 여럿.
for(const hz of bellNotes){
  const data=baked.get("bell/"+hz),all=spectrum(data);
  assert.ok(Math.abs(all.peak(200,4000)/hz-1)<.012,"종 "+hz+"Hz 의 음높이 "+all.peak(200,4000).toFixed(0));
  assert.ok(all.share(hz*2.6,hz*2.9)>.01&&all.share(hz*1.9,hz*2.1)>.002,"종 "+hz+"Hz 의 배음");
  assert.ok(stats(data.subarray(rate)).rms>.002,"종의 꼬리가 1초 넘게 남아야 함");
}
// 북: 낮은 울림이 내려앉고, 채가 가죽을 치는 소리가 처음에 있다.
for(const data of takes("drum/")){
  const early=spectrum(data,rate,0,Math.round(rate*.12)).peak(40,140),late=spectrum(data,rate,Math.round(rate*.35),Math.round(rate*.8)).peak(40,140);
  assert.ok(early>late+4&&late>52&&late<70&&early<105,"북의 울림 "+early.toFixed(0)+"→"+late.toFixed(0)+"Hz");
  assert.ok(spectrum(data,rate,0,Math.round(rate*.03)).share(600,4000)>spectrum(data,rate,Math.round(rate*.2)).share(600,4000)*5,"채 소리는 처음에만");
}
for(const data of takes("gull/")){
  const all=spectrum(data);
  assert.ok(all.share(1400,3600)>.6&&all.share(0,450)<.02,"갈매기 목소리의 공명 "+all.share(1400,3600).toFixed(2));
}
for(const data of takes("cricket/"))assert.ok(spectrum(data).share(4000,5300)>.85,"귀뚜라미의 음높이");
{
  const open=baked.get("rain/open"),cover=baked.get("rain/cover"),a=spectrum(open),b=spectrum(cover);
  assert.ok(a.centroid>b.centroid*3&&a.share(2000,rate)>.6&&b.share(0,1000)>.8,"지붕 아래 비는 훨씬 먹먹해야 함");
  assert.ok(stats(open).kurtosis>3.3&&stats(cover).kurtosis>4,"빗방울이 낱낱이 들려야 함 "+stats(open).kurtosis.toFixed(1)+" / "+stats(cover).kurtosis.toFixed(1));
}

// ── 표 ────────────────────────────────────────────────────────────────────
const cell=(text,width)=>String(text).padStart(width);
console.log("이름".padEnd(18)+cell("변주",3)+cell("길이s",7)+cell("최대dB",7)+cell("RMSdB",7)+cell("중심Hz",7)+
  cell("<150",6)+cell("-500",6)+cell(">4k",6)+cell("굽기ms",7)+cell("최장단계",6));
let slowestStage=0,slowestName="";
for(const [key,names] of groups){
  const rows=names.map(name=>{
    const data=baked.get(name),s=stats(data),f=spectrum(data),t=timing.get(name);
    if(t.slowest>slowestStage){slowestStage=t.slowest;slowestName=name;}
    return {seconds:data.length/rate,peak:s.peak,rms:s.rms,centroid:f.centroid,low:f.share(0,150),lowMid:f.share(150,500),top:f.share(4000,rate),ms:t.total,stage:t.slowest};
  });
  const of=field=>mean(rows.map(row=>row[field])),most=field=>Math.max(...rows.map(row=>row[field]));
  console.log(key.padEnd(20)+cell(names.length,3)+cell(of("seconds").toFixed(2),8)+cell(db(most("peak")).toFixed(1),8)+cell(db(of("rms")).toFixed(1),8)+
    cell(of("centroid").toFixed(0),8)+cell((of("low")*100).toFixed(0)+"%",6)+cell((of("lowMid")*100).toFixed(0)+"%",6)+
    cell((of("top")*100).toFixed(0)+"%",6)+cell(most("ms").toFixed(1),8)+cell(most("stage").toFixed(1),8));
}
const firstStep=cold.get("step/stone/walk0"),coldSum=[...cold.values()].reduce((sum,ms)=>sum+ms,0);
console.log("\n한 번에 가장 오래 멈추는 굽기 단계: "+slowestStage.toFixed(1)+"ms ("+slowestName+"). 예열 전 첫 발소리 "+firstStep.toFixed(1)+
  "ms, 모든 소리를 처음 굽는 데 모두 "+coldSum.toFixed(0)+"ms(게임은 쓰일 때 하나씩만 굽는다).");
assert.ok(slowestStage<40,"굽기 한 단계가 너무 김 "+slowestStage.toFixed(1)+"ms");

// ── 게임에서 들리는 크기: 예전 소리와 견준다 ──────────────────────────────────
// 한 번 울리는 소리는 LAFmax, 이어지는 소리는 LAeq. 괄호 안은 허용 범위(dB).
console.log("\n게임에서 들리는 크기(A 가중 dB, 예전 → 지금)");
function compare(label,before,after,low,high){
  const change=after-before;
  console.log("  "+label.padEnd(24)+cell(before.toFixed(1),7)+" → "+cell(after.toFixed(1),6)+cell((change>=0?"+":"")+change.toFixed(1),7)+"   ("+low+" ~ "+(high>0?"+":"")+high+")");
  assert.ok(change>=low&&change<=high,label+": 예전보다 "+change.toFixed(1)+"dB");
}
const played=(names,gain)=>mean(names.map(name=>fastLevel(baked.get(name),gain)));
const oldStep=fastLevel(legacy.step,1,oldRate);
// 예전에는 1.55 m(달리면 3.25 m)마다 한 번 났고 이제는 발이 닿을 때마다 난다(걷기 0.36초, 달리기 0.237초).
// 그래서 한 걸음은 예전보다 1.5 dB 작게 두고, 표면의 성질만큼만 더하고 뺀다(자갈·눈·물은 조금 크게, 모래·풀은 조금 작게).
const trim=-1.5,lean={stone:0,asphalt:-.5,floor:0,wood:0,earth:-1,grass:-1.5,sand:-2,gravel:2.5,snow:2,wet:1,water:4};
for(const surface of stepSurfaces)compare("발소리 "+surface,oldStep,played(stepNames(surface),foleyLevels.step[surface]),trim+lean[surface]-2,trim+lean[surface]+2);
{
  // 걷는 동안의 평균 크기(LAeq): 걸음 하나의 노출량에 걸음 수를 곱한 것.
  const pace=(names,gain,every)=>mean(names.map(name=>exposure(baked.get(name),gain)))-10*Math.log10(every);
  const was=(every)=>exposure(legacy.step,1,oldRate)-10*Math.log10(every);
  compare("걷는 동안 평균(돌)",was(1.55/2.58),pace(stepNames("stone"),foleyLevels.step.stone,.36),-2,2);
  compare("달리는 걸음 하나(돌)",oldStep,played(stepNames("stone","run"),foleyLevels.step.stone*foleyLevels.run),-2.5,2.5);
  compare("달리는 동안 평균(돌)",was(3.25/6.675),pace(stepNames("stone","run"),foleyLevels.step.stone*foleyLevels.run,.237),-1,4);
}
compare("  (예전 눈길과 견주면)",fastLevel(legacy.snow,1,oldRate),played(stepNames("snow"),foleyLevels.step.snow),-6,3);
compare("  (예전 젖은 길과 견주면)",fastLevel(legacy.wet,1,oldRate),played(stepNames("wet"),foleyLevels.step.wet),-4,4);
compare("  (예전 나무 바닥과 견주면)",fastLevel(legacy.wood,1,oldRate),played(stepNames("wood"),foleyLevels.step.wood),-2,8);
compare("물 튀김",fastLevel(legacy.splash,1,oldRate),played(groups.get("splash/"),foleyLevels.splash),-3,3);
compare("갈매기",fastLevel(legacy.gull,1,oldRate),played(groups.get("gull/"),foleyLevels.gull),-3,3);
compare("귀뚜라미",fastLevel(legacy.cricket,1,oldRate),played(groups.get("cricket/"),foleyLevels.cricket),-3,3);
{
  const chime=new Float32Array(Math.round(rate*2.1));
  place(chime,baked.get("bell/784"),0,foleyLevels.bell);place(chime,baked.get("bell/988"),.26,foleyLevels.bell);
  compare("버스 안내 종",fastLevel(legacy.chime,1,oldRate),fastLevel(chime),-3,3);
}
// 예전 북은 150Hz 아래의 잡음이 0.36초 울리는 것이었다. 새 북은 귀에 들리는 크기를 그와 같게
// 맞추되, 낮은 울림이 1초 가까이 이어지므로 가중 없는 에너지는 조금 더 크다.
compare("북",fastLevel(legacy.drum,1,oldRate),played(groups.get("drum/"),foleyLevels.drum),-3,3);
{
  const energy=(data,gain,sampleRate)=>10*Math.log10(stats(data).rms**2*gain*gain*data.length/sampleRate);
  const was=energy(legacy.drum,1,oldRate),is=mean(takes("drum/").map(data=>energy(data,foleyLevels.drum,rate)));
  console.log("    가중 없는 에너지 "+was.toFixed(1)+" → "+is.toFixed(1)+"dB, 최대값 "+stats(legacy.drum).peak.toFixed(3)+" → "+(stats(baked.get("drum/0")).peak*foleyLevels.drum).toFixed(3));
  assert.ok(is<was+7&&stats(baked.get("drum/0")).peak*foleyLevels.drum<stats(legacy.drum).peak*1.4,"북의 낮은 울림이 예전보다 지나치게 커지면 안 됨");
}
compare("비(트인 곳)",meanLevel(legacy.rain,1,oldRate),meanLevel(baked.get("rain/open"),foleyLevels.rain),-3,3);
compare("비(지붕 아래)",meanLevel(legacy.rainCover,1,oldRate),meanLevel(baked.get("rain/cover"),foleyLevels.rainCover),-1,6);
// 예전 버스는 300Hz 아래의 삼각파였다. 새 버스는 파형의 크기를 그보다 작게 두되,
// 엔진의 달그락거림이 들리므로 A 가중으로는 커진다.
compare("버스(공회전, 곁에서)",meanLevel(legacy.busIdle,1,oldRate),meanLevel(busNow.idle),0,16);
compare("버스(주행, 곁에서)",meanLevel(legacy.busCruise,1,oldRate),meanLevel(busNow.cruise),0,16);
compare("버스(주행, 실내)",meanLevel(legacy.busCabin,1,oldRate),meanLevel(busNow.cabin),-3,12);
console.log("  가중 없는 RMS(dBFS): 공회전 "+db(stats(legacy.busIdle).rms).toFixed(1)+" → "+db(stats(busNow.idle).rms).toFixed(1)+
  ", 주행 "+db(stats(legacy.busCruise).rms).toFixed(1)+" → "+db(stats(busNow.cruise).rms).toFixed(1)+
  ", 실내 "+db(stats(legacy.busCabin).rms).toFixed(1)+" → "+db(stats(busNow.cabin).rms).toFixed(1));
for(const [was,is] of [[legacy.busIdle,busNow.idle],[legacy.busCruise,busNow.cruise],[legacy.busCabin,busNow.cabin]])
  assert.ok(stats(is).rms<stats(was).rms*1.05,"버스 파형이 예전보다 커지면 안 됨");
{
  const cue=(name,inside)=>{
    const track={};busCues(track,{id:1,moving:true,speed:8,proximity:1,inside},0);
    const gain=busCues(track,{id:1,moving:false,speed:0,remaining:9000,proximity:1,inside},.5).find(found=>found.name===name).gain;
    return fastLevel(baked.get(name),gain);
  };
  console.log("  에어 브레이크 "+cue("bus/brake",false).toFixed(1)+", 문 열림 "+cue("bus/door-open",false).toFixed(1)+
    " (실내 "+cue("bus/brake",true).toFixed(1)+", "+cue("bus/door-open",true).toFixed(1)+"), 곁의 주행 엔진 "+meanLevel(busNow.cruise).toFixed(1));
  assert.ok(cue("bus/brake",false)<meanLevel(busNow.cruise)+12&&cue("bus/brake",false)>meanLevel(busNow.idle)-3,"에어 브레이크는 엔진 곁에서 들릴 만큼만");
}

// ── 발 디딤 신호 ────────────────────────────────────────────────────────
// 발소리는 아바타 모델이 "이 발이 닿았다"고 알릴 때 난다(walker-model.js 의 footfalls).
// 그 신호가 걸음 수만큼, 발을 번갈아, 발이 실제로 바닥에 놓이는 프레임에 오는지 본다.
// 발 고정(IK)을 쓰는 3인칭과 걸음 주기만 쓰는 경우를 20~120 Hz 에서 모두 돌린다.
let gait=null;
try{
  const T=await import("three"),{makeWalkerModels,footfalls}=await import("../public/walker-model.js");
  gait={T,makeWalkerModels,footfalls};
}catch(error){
  console.log("\n발 디딤 신호: three 나 아바타 모델을 불러오지 못해 건너뜀 ("+String(error.message).split("\n")[0]+")");
}
if(gait){
  const {T,makeWalkerModels,footfalls}=gait;
  const paint=new Proxy({createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),
    measureText:text=>({width:16*text.length})},{get:(target,key)=>target[key]??(()=>{})});
  const hadDocument=Object.hasOwn(globalThis,"document"),oldDocument=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>paint})};
  const scene=new T.Group(),point=new T.Vector3();
  const kit=makeWalkerModels(T,scene,{wx:x=>x,wz:z=>z},()=>Object.assign(()=>{},{dispose(){}}));
  let made=0;
  // plan: [{until(초), speed, jump, blocked, preview}]. 돌려주는 것은 신호 목록과 걸음 주기의 반 바퀴 수.
  function walk(plan,{hz=60,solved=false,id="me"}={}){
    const model=kit.create(0xe67f62,null,null,"gait-"+made++);
    const p={id,x:100,y:100,heading:90,character:"woman",look:{hair:"twintails",outfit:"jacket"},stepping:false,running:false,vx:0,vy:0};
    const events=[],turns=[];
    let now=5000,side=null;
    footfalls.id="me";
    footfalls.step=(foot,sprint)=>{
      scene.updateMatrixWorld(true);
      const ankles=model.legs.map(leg=>leg.end.getWorldPosition(point).y);
      events.push({at:now-5000,foot,sprint,locked:model.footPlan?.feet[foot].locked??null,drop:ankles[1-foot]-ankles[foot]});
    };
    const dt=1/hz;
    for(let t=0;t<plan.at(-1).until-1e-9;t+=dt){
      const stage=plan.find(found=>t<found.until),speed=stage.speed??0;
      now+=dt*1000;
      Object.assign(p,{stepping:speed>0||Boolean(stage.blocked),running:speed>3,vx:stage.blocked?0:speed,blocked:Boolean(stage.blocked),preview:stage.preview});
      if(!stage.blocked)p.x+=speed*dt;
      kit.update(model,p,{now,clock:now,delta:dt,floor:0,jump:stage.jump??0,terrain:solved?()=>0:null});
      // 걸음 주기의 앞 반은 0번 발, 뒤 반은 1번 발의 차례다.
      const half=model.phase<.5?0:1;
      if(side!==null&&half!==side&&speed>0&&!stage.blocked&&!stage.jump)turns.push({at:now-5000,foot:half});
      side=half;
    }
    footfalls.id=null;footfalls.step=null;
    // 그 발의 차례가 시작된 뒤 신호가 오기까지 걸린 시간.
    for(const event of events)event.sinceTurn=event.at-(turns.findLast(turn=>turn.at<=event.at+1e-6&&turn.foot===event.foot)?.at??NaN);
    return {events,halves:turns.length};
  }
  const report=[];
  for(const [name,speed,cadence] of [["걷기",2.58,1.39],["달리기",6.675,2.11]]){
    const step=500/cadence;
    for(const solved of [false,true])for(const hz of [20,30,60,120]){
      const {events,halves}=walk([{until:8,speed}],{hz,solved}),label=name+(solved?" 발 고정 ":" 주기 ")+hz+"Hz";
      assert.ok(Math.abs(events.length-halves)<=1&&events.length>=Math.floor(8000/step)-2,label+": 걸음 수 "+halves+"에 신호 "+events.length);
      assert.ok(events.slice(1).every((event,i)=>event.foot!==events[i].foot),label+": 발이 번갈아 오지 않음");
      const settled=events.filter(event=>event.at>1000),gaps=settled.slice(1).map((event,i)=>event.at-settled[i].at);
      const mean=gaps.reduce((sum,gap)=>sum+gap,0)/gaps.length;
      assert.ok(Math.abs(mean-step)<step*.03,label+": 간격 "+mean.toFixed(0)+" ms, 기대 "+step.toFixed(0));
      assert.ok(Math.max(...gaps)-Math.min(...gaps)<=2000/hz+1,label+": 간격이 고르지 않음");
      assert.ok(settled.every(event=>Math.abs(event.sprint-(speed>3?1:0))<.05),label+": 달리기 정도");
      if(solved){
        // 고정된 발이 닿은 발이고, 다른 발은 아직 들려 있어야 한다.
        assert.ok(events.every(event=>event.locked===true),label+": 알린 발이 바닥에 고정돼 있지 않음");
        assert.ok(settled.every(event=>event.drop>.03),label+": 알린 발이 다른 발보다 낮지 않음");
      }else assert.ok(settled.every(event=>Math.abs(event.sinceTurn)<1e-6),label+": 걸음 주기의 반 바퀴와 같은 프레임이 아님");
      if(hz===60)report.push(name+(solved?" 발 고정 ":" 주기 ")+mean.toFixed(0)+" ms"+(solved?"(반 바퀴 뒤 "+
        (settled.reduce((sum,event)=>sum+event.sinceTurn,0)/settled.length).toFixed(0)+" ms)":""));
    }
  }
  for(const solved of [false,true]){
    const quiet=(plan,options)=>walk(plan,{solved,...options}).events;
    assert.equal(quiet([{until:3,speed:2.58}],{id:"someone"}).length,0,"다른 사람의 걸음은 알리지 않음");
    assert.equal(quiet([{until:3,speed:2.58,preview:true}]).length,0,"옷장 미리보기는 알리지 않음");
    assert.equal(quiet([{until:3}]).length,0,"서 있을 때는 없음");
    assert.equal(quiet([{until:3,blocked:true}]).length,0,"벽에 막혀 제자리걸음일 때는 없음");
    assert.equal(quiet([{until:1,speed:2.58},{until:3,speed:2.58,jump:.6},{until:3.02,speed:2.58}]).filter(event=>event.at>1000).length,0,"공중에서는 없음");
    // 멈췄다 걷기 시작할 때는 첫 발이 닿을 때까지 기다린다.
    const starts=quiet([{until:1},{until:3,speed:2.58}]);
    assert.ok(starts.length>=3&&starts[0].at>=1150&&starts[0].at<1500,"출발 뒤 첫 신호 "+starts[0]?.at);
  }
  if(hadDocument)globalThis.document=oldDocument;else delete globalThis.document;
  console.log("\n발 디딤 신호(60Hz): "+report.join(", ")+". 20~120Hz 에서 걸음마다 한 번, 발을 번갈아; 정지·막힘·점프·다른 사람·미리보기에서는 없음.");
}

// ── 걸음을 소리로 옮기는 쪽: public/walk.js ────────────────────────────────
// walk.js 는 페이지 전체를 물고 있어 여기서 불러올 수 없다. 발소리를 다루는 두 토막
// (STRIDE_GRACE 부터 soundscape 앞까지, 그리고 soundscape 안의 점프·걸음 부분)만 글자
// 그대로 떼어 가짜 세계에 끼워 돌린다. 토막의 모양이 바뀌면 이 검사도 함께 고쳐야 한다.
let strolled="";
{
  const text=readFileSync(new URL("../public/walk.js",import.meta.url),"utf8").replaceAll("\r","");
  const cut=(from,to)=>{
    const a=text.indexOf(from),b=text.indexOf(to,a+1);
    assert.ok(a>=0&&b>a,"walk.js 에서 발소리 토막을 찾지 못함: "+from);
    return text.slice(a,b);
  };
  const helpers=cut("const STRIDE_GRACE=","function soundscape("),
    fragment=cut("  const leap=jumpInProgress(time)?me.jump:0;","  if(sound.enabled&&!document.hidden){");
  const build=new Function("env",
    "let {me,sound,world,session,inGyeongju,playerWater,inSwimmingDepth,loftStair,interiorAt,currentEnvironment,"+
    "amFollowingHands,gameTime,jumpInProgress,isCycling,footfalls,queueMicrotask}=env;\nlet lastFrame=0;\n"+helpers+
    "\nfunction steps(time,travelled,running){\n"+fragment+"\n}\nreturn {steps,stepGround,frame(now){lastFrame=now;}};");
  // 가짜 세계. 걸음 소리는 played 에 쌓인다. 시간은 ms, 게임 시계와 프레임 시계가 같다.
  function place(options={}){
    const played=[];
    const env={
      me:{x:0,y:0,up:false,onBack:false,jump:0,seat:null,groundSit:false,bus:null,coast:null,...options.me},
      sound:{enabled:true,step:(ground,detail)=>played.push({ground,...detail,at:env.now})},
      world:{...options.world},session:{id:"me"},inGyeongju:Boolean(options.pool),
      playerWater:()=>options.pool??null,inSwimmingDepth:water=>water?.kind==="wave"&&water.depth-water.level>.53,
      loftStair:()=>options.stair??null,interiorAt:()=>options.indoors??null,
      currentEnvironment:{snow:0,rain:0,...options.weather},amFollowingHands:()=>Boolean(options.following),
      gameTime:now=>now,jumpInProgress:()=>Boolean(env.me.jump),isCycling:()=>false,
      footfalls:{id:null,step:null},queueMicrotask:run=>run(),now:0
    };
    let game;
    try{game=build(env);}catch(error){assert.fail("walk.js 의 발소리 토막을 돌리지 못함(검사를 고쳐야 함): "+error.message);}
    return {env,game,played};
  }
  // seconds 동안 speed(m/s)로 걷는다. every 가 있으면 모델이 그 간격(ms)으로 발 디딤을 알린다.
  function stroll(sim,{seconds,speed,every=0,running=speed>3,hz=60}){
    const {env,game}=sim;
    let next=every||Infinity,foot=0;
    for(let t=0;t<seconds*1000-1e-6;t+=1000/hz){
      env.now=t;game.frame(t);
      game.steps(t,speed/hz,running);
      if(t>=next){next+=every;env.footfalls.step(foot^=1,running?1:0);}
    }
    return sim.played;
  }
  const gapsOf=played=>played.slice(1).map((step,i)=>step.at-played[i].at);
  // 모델이 알리는 걸음이 그대로 소리가 되고, 거리로 세는 예비 걸음은 끼어들지 않는다.
  const walked=stroll(place(),{seconds:10,speed:2.58,every:360}),ran=stroll(place(),{seconds:10,speed:6.675,every:237});
  assert.ok(walked.length===27&&walked.every(step=>step.ground==="stone"&&step.running===false),"걷기: 알린 걸음 27번에 소리 "+walked.length);
  assert.ok(walked.slice(1).every((step,i)=>step.foot!==walked[i].foot),"걷기: 발이 번갈아 오지 않음");
  assert.ok(ran.length===42&&ran.every(step=>step.running===true),"달리기: 알린 걸음 42번에 소리 "+ran.length);
  {
    const sim=place();stroll(sim,{seconds:1,speed:2.58});
    assert.equal(sim.env.footfalls.id,"me","모델에게 누구의 걸음을 알릴지 일러 둠");
  }
  // 알림이 없으면(3D 화면 없이 걷는 경우) 0.9초와 2.4 m 를 기다린 뒤 걸음 폭마다 낸다.
  const unseen=stroll(place(),{seconds:10,speed:2.58}),unseenRun=stroll(place(),{seconds:10,speed:6.675});
  assert.ok(unseen[0].at>900&&unseen[0].at<1000&&gapsOf(unseen).every(gap=>Math.abs(gap-360)<20),"알림 없는 걷기: "+unseen[0].at.toFixed(0)+" ms 부터 "+gapsOf(unseen)[3].toFixed(0)+" ms 마다");
  assert.ok(unseen.slice(1).every((step,i)=>step.foot!==unseen[i].foot),"알림 없는 걷기: 발이 번갈아 오지 않음");
  assert.ok(unseenRun[0].at>900&&gapsOf(unseenRun).every(gap=>Math.abs(gap-237)<20)&&unseenRun.every(step=>step.running),"알림 없는 달리기");
  // 알림이 드문 느린 걸음이나 첫 알림이 늦은 출발에 예비 걸음이 덧붙지 않는다.
  assert.equal(stroll(place(),{seconds:20,speed:.3,every:1050}).length,19,"느린 걸음에 예비 걸음이 끼어듦");
  const dash=stroll(place(),{seconds:3,speed:6.675,every:400});
  assert.ok(dash.length===7&&dash[0].at>=400,"첫 알림 앞에 예비 걸음이 끼어듦");
  {
    // 걷는 프레임이 아닐 때의 알림은 버리고, 0.13초 안에 겹친 알림은 한 번만 낸다.
    const {env,game,played}=place();
    const at=(now,travelled)=>{env.now=now;game.frame(now);if(travelled!=null)game.steps(now,travelled,false);};
    at(100);env.footfalls.step(0,0);
    assert.equal(played.length,0,"걷지 않는 프레임의 알림은 소리 없음");
    at(120,.04);env.footfalls.step(0,0);at(170,.04);env.footfalls.step(1,0);
    assert.equal(played.length,1,"50 ms 사이의 두 알림은 한 걸음");
    at(400,0);env.footfalls.step(1,0);
    assert.equal(played.length,1,"서 있는 프레임의 알림은 소리 없음");
  }
  let landed;
  {
    // 점프: 공중에서는 조용하고, 내려설 때 두 발 착지가 한 번. 이어 뛰어도 뛸 때마다 한 번.
    const {env,game,played}=place();
    let t=0;
    const frames=(ms,jump)=>{for(const end=t+ms;t<end;t+=1000/60){env.now=t;game.frame(t);env.me.jump=jump;game.steps(t,.04,false);env.footfalls.step(0,0);}};
    frames(200,0);
    const before=played.length;
    frames(950,t);
    assert.equal(played.length,before,"공중에서 걸음 소리가 남");
    frames(950,t);frames(400,0);
    landed=played.filter(step=>step.landing);
    assert.ok(landed.length===2&&landed.every(step=>Math.abs(step.landing-.59)<.03&&step.ground==="stone"),"착지 "+landed.map(step=>step.landing));
    assert.ok(!played.at(-1).landing&&played.at(-1).at-landed[1].at>=130,"착지 뒤에는 0.13초를 띄우고 걸음이 이어짐");
    // 오래 떨어지면 가장 세게, 앉거나 탈것·물로 내려서면 착지 소리 없음, 오래전에 본 점프는 잊는다.
    const air=(airtime,state)=>{
      const sim=place();
      for(let now=0;now<airtime+120;now+=1000/60){
        sim.env.now=now;sim.game.frame(now);sim.env.me.jump=now>=100&&now<100+airtime?100:0;
        if(now>=100+airtime&&state)Object.assign(sim.env.me,state);
        sim.game.steps(now,0,false);
      }
      return sim.played;
    };
    const fall=air(2000);
    assert.ok(fall.length===1&&fall[0].landing===1,"긴 낙하의 착지");
    assert.ok(Math.abs(air(300)[0].landing-.35)<1e-9,"짧은 점프의 착지");
    for(const state of [{seat:3},{bus:{index:1}},{coast:{mode:"swim"}},{groundSit:true}])assert.equal(air(700,state).length,0,"착지 소리가 나면 안 됨: "+JSON.stringify(state));
    assert.equal(air(700,{coast:{mode:"deck"}}).length,1,"갑판에서는 착지 소리");
    const stale=place();
    stale.game.frame(0);stale.env.me.jump=1;stale.game.steps(0,0,false);
    stale.env.me.jump=0;stale.env.now=60000;stale.game.frame(60000);stale.game.steps(60000,0,false);
    assert.equal(stale.played.length,0,"오래전 점프의 착지 소리가 남");
  }
  // 발밑: 물 → 실내(다락은 나무) → 눈 → 비 → 다락·다락 계단 → world.surfaceUnder → 돌.
  const grounds=[
    [{},"stone"],
    [{world:{surfaceUnder:()=>"grass"}},"grass"],
    [{world:{surfaceUnder:()=>null}},"stone"],
    [{world:{surfaceUnder:()=>"grass"},me:{up:true}},"wood"],
    [{world:{surfaceUnder:()=>"grass"},stair:1.2},"wood"],
    [{indoors:{id:"cafe"},world:{surfaceUnder:()=>"grass"}},"floor"],
    [{indoors:{id:"cafe"},me:{up:true}},"wood"],
    [{indoors:{id:"cafe"},weather:{snow:1,rain:1}},"floor"],
    [{weather:{snow:.5},world:{surfaceUnder:()=>"grass"}},"snow"],
    [{weather:{rain:.5},world:{surfaceUnder:()=>"asphalt"}},"wet"],
    [{weather:{rain:.5,snow:.5}},"snow"],
    [{weather:{rain:.1,snow:.1},world:{surfaceUnder:()=>"sand"}},"sand"],
    [{pool:{kind:"kids",level:.2,depth:.3},weather:{snow:1}},"water"],
    [{pool:{kind:"wave",level:.1,depth:.5}},"water"],
    [{pool:{kind:"wave",level:.1,depth:1.2}},null],
    [{pool:{kind:"river",level:.4}},null]
  ];
  for(const [options,ground] of grounds)assert.equal(place(options).game.stepGround(0),ground,"발밑 "+JSON.stringify(options,(key,value)=>typeof value==="function"?String(value()):value));
  {
    // world.surfaceUnder 에는 걷는 이의 자리 (me.x, me.y) 와, 층·탈것을 알 수 있게 걷는 이 자신을 넘긴다.
    const asked=[],sim=place({me:{x:12.5,y:-7},world:{surfaceUnder:(...at)=>{asked.push(at);return "gravel";}}});
    assert.ok(sim.game.stepGround(0)==="gravel"&&asked.length===1&&asked[0].length===3&&asked[0][0]===12.5&&asked[0][1]===-7&&asked[0][2]===sim.env.me,
      "surfaceUnder 에 넘긴 자리");
  }
  // 업혀 있거나 손을 잡고 따라가거나 튜브·수영 중이면 걸음 소리가 없고, 얕은 물에서는 첨벙인다.
  for(const options of [{me:{onBack:true}},{following:true},{pool:{kind:"river",level:.4}},{pool:{kind:"wave",level:.1,depth:1.2}}])for(const every of [360,0])
    assert.equal(stroll(place(options),{seconds:5,speed:2.58,every}).length,0,"걸음 소리가 나면 안 됨: "+JSON.stringify(options));
  {
    const muted=place();muted.env.sound.enabled=false;
    assert.equal(stroll(muted,{seconds:5,speed:2.58,every:360}).length,0,"소리를 껐는데 걸음 소리가 남");
    const wading=stroll(place({pool:{kind:"kids",level:.2,depth:.3}}),{seconds:5,speed:1.4,every:480});
    assert.ok(wading.length>=9&&wading.every(step=>step.ground==="water"),"얕은 물의 걸음");
  }
  strolled="알린 걸음 그대로(10초에 걷기 "+walked.length+"·달리기 "+ran.length+"), 알림이 없으면 "+(unseen[0].at/1000).toFixed(2)+"초 뒤부터 걸음 폭마다, 착지 세기 "+
    landed[0].landing.toFixed(2)+", 발밑 "+grounds.length+"가지";
  console.log("\n걸음 → 소리(walk.js 의 토막을 떼어 돌림): "+strolled+".");
}

// ── 배선 ────────────────────────────────────────────────────────────
// 소리 장치 없이 가짜 AudioContext 로 public/sound.js 의 새 경로를 실제로 돌린다.
// 처음 쓸 때만 굽는지, 예약이 과거로 가지 않는지, 시작한 음원이 모두 멈추거나
// 끝난 뒤 떼어지는지, 변주·크기·좌우 규칙과 버스 정차 신호가 그대로 나오는지 본다.
{
  const {setTimeout:wait}=await import("node:timers/promises");
  const page=new EventTarget();
  const kept=["addEventListener","document","fetch","window"].map(key=>[key,Object.hasOwn(globalThis,key),globalThis[key]]);
  globalThis.addEventListener=page.addEventListener.bind(page);
  globalThis.document=Object.assign(new EventTarget(),{hidden:false});
  globalThis.fetch=async()=>({ok:false});
  const nodes=[],sources=[],buffers=[];
  let ctx=null;
  const onTime=at=>assert.ok(Number.isFinite(at)&&at>=ctx.currentTime-1e-9,"과거로 예약함: "+at+" < "+ctx.currentTime);
  class Param {
    value=0;target=null;
    setTargetAtTime(value,at,tau){assert.ok(Number.isFinite(value)&&tau>0);onTime(at);this.value=this.target=value;}
    setValueAtTime(value,at){onTime(at);this.value=value;}
    linearRampToValueAtTime(value,at){onTime(at);this.value=value;}
    exponentialRampToValueAtTime(value,at){assert.ok(value>0,"지수 램프는 0 으로 갈 수 없음");onTime(at);this.value=value;}
    cancelScheduledValues(){}
  }
  class Node {
    outputs=[];
    constructor(fields){Object.assign(this,fields);nodes.push(this);}
    connect(out){this.outputs.push(out);return out;}
    disconnect(){this.disconnected=true;}
    start(when=0,offset=0){
      assert.ok(!this.started,"두 번 시작함");
      if(when!==0)onTime(when);
      assert.ok(this.buffer?offset>=0&&offset<=this.buffer.duration:offset===0,"시작 위치가 버퍼 밖");
      this.started=true;this.at=Math.max(when,ctx.currentTime);this.offset=offset;sources.push(this);
    }
    stop(){assert.ok(this.started&&!this.stopped,"시작하지 않았거나 이미 멈춘 음원");this.stopped=true;}
  }
  class Context extends EventTarget {
    state="running";currentTime=0;sampleRate=48000;destination={};
    createBuffer(channels,length,sampleRate){
      const data=new Float32Array(length),buffer={channels,length,sampleRate,duration:length/sampleRate,getChannelData:()=>data};
      buffers.push(buffer);return buffer;
    }
    createGain(){return new Node({gain:new Param()});}
    createBiquadFilter(){return new Node({frequency:new Param(),Q:new Param()});}
    createStereoPanner(){return new Node({pan:new Param()});}
    createBufferSource(){return new Node({playbackRate:new Param(),detune:new Param()});}
    createPeriodicWave(real,imag){return imag;}
    createOscillator(){return new Node({frequency:new Param(),setPeriodicWave(){}});}
  }
  globalThis.window={AudioContext:Context};
  const {makeSound}=await import("../public/sound.js");
  const audio=makeSound();
  if(!audio.enabled)audio.toggle();
  audio.step("stone");audio.bus({distance:5,moving:true,speed:8});audio.rain(1);audio.chime("bus");
  assert.equal(nodes.length,0,"깨우기 전에는 아무것도 만들지 않음");
  ctx=audio.wake();
  const master=audio.output;
  assert.ok(ctx&&master&&buffers.length===1,"시작할 때는 잡음 버퍼 하나뿐이고 효과음은 굽지 않음");
  const bakes=()=>buffers.length-1;
  // 시간을 보내면서, 한 번만 울리는 음원은 다 울린 때에 끝났다고 알려 준다.
  const pass=seconds=>{
    ctx.currentTime+=seconds;
    for(const source of sources)if(!source.loop&&!source.ended&&!source.stopped&&
      source.at+(source.buffer.duration-source.offset)/source.playbackRate.value<=ctx.currentTime){source.ended=true;source.onended?.();}
  };
  const chain=source=>{const path=[source];while(path.at(-1)!==master&&path.at(-1).outputs.length)path.push(path.at(-1).outputs[0]);return path;};
  const near=(value,goal,spread,label)=>assert.ok(value>=goal*(1-spread)-1e-9&&value<=goal*(1+spread)+1e-9,label+": "+value+" ≠ "+goal);
  // 굽기와 정리는 실제 타이머로 돌아간다. 바쁜 기계에서도 흔들리지 않게 조건이 될 때까지 기다린다.
  const until=async(done,label)=>{
    for(let i=0;i<800&&!done();i++)await wait(5);
    assert.ok(done(),label);
  };

  // 발소리: 처음 쓰는 표면의 한 변주만 그 자리에서 구워 바로 낸다.
  audio.step("grass",{foot:0});
  assert.equal(bakes(),1,"첫 걸음은 변주 하나만 구움");
  assert.equal(buffers.at(-1).sampleRate,FOLEY_RATE);
  assert.equal(sources.length,1,"첫 걸음이 같은 호출 안에서 나야 함");
  {
    const [voice,volume,stereo,out]=chain(sources[0]);
    assert.ok(out===master&&voice.at===ctx.currentTime,"발소리는 음원→크기→좌우→마스터로 바로");
    near(volume.gain.value,foleyLevels.step.grass,.151,"풀 걸음 크기");
    near(voice.playbackRate.value,1,.0601,"걸음 빠르기");
    assert.equal(stereo.pan.value,.06,"0번(오른)발은 오른쪽으로 조금");
  }
  let last=sources[0].buffer;
  for(let i=1;i<=40;i++){
    pass(.36);
    const from=sources.length;
    audio.step("grass",{foot:i%2});
    // 방금 다른 것을 구웠다면 새 변주는 다음 틈에 구워서 낸다(게임에서는 걸음 사이가 멀어 바로 굽는다).
    await until(()=>sources.length>from,"걸음 소리가 나지 않음");
    assert.equal(sources.length,from+1,"걸음마다 소리 하나");
    const voice=sources.at(-1);
    assert.ok(voice.buffer!==last,"같은 변주가 연달아 남");last=voice.buffer;
    assert.equal(chain(voice)[2].pan.value,i%2?-.06:.06);
  }
  assert.equal(bakes(),stepModes.walk.takes,"풀 걷기 변주는 "+stepModes.walk.takes+"개뿐");
  pass(1);
  let from=sources.length;
  audio.step("grass",{running:true,foot:1});await until(()=>sources.length>from,"달리기 걸음");
  near(chain(sources.at(-1))[1].gain.value,foleyLevels.step.grass*foleyLevels.run,.151,"달리기 걸음 크기");
  pass(1);from=sources.length;
  audio.step("stone",{landing:.6});await until(()=>sources.length>from,"착지");
  {
    const [voice,volume,stereo]=chain(sources.at(-1));
    near(volume.gain.value,foleyLevels.step.stone*foleyLevels.land*1.05,.151,"착지 크기");
    assert.equal(stereo.pan.value,0,"착지는 가운데");
    assert.ok(voice.buffer.duration>.15);
  }
  pass(1);
  from=sources.length;
  audio.step("no such ground");audio.step();await until(()=>sources.length>=from+2,"모르는 표면은 돌바닥 소리로");
  assert.equal(sources.length,from+2);
  pass(2);
  assert.ok(sources.every(source=>source.ended&&chain(source).slice(0,3).every(node=>node.disconnected)),"다 울린 걸음은 떼어 냄");

  // 버스: 엔진과 노면 반복음은 가까워졌을 때 굽고, 다 구워진 다음 호출에서 튼다.
  const bus=(state,step=.125)=>{pass(step);audio.bus({id:3,distance:12,pan:.2,inside:false,...state});};
  const count=sources.length,bakedBefore=bakes();
  bus({distance:500,moving:true,speed:9});
  assert.equal(bakes(),bakedBefore,"먼 버스 때문에 굽지는 않음");
  bus({moving:true,speed:9});
  assert.equal(sources.length,count,"굽는 동안에는 아직 소리가 없음");
  await until(()=>bakes()>=bakedBefore+2,"엔진과 노면을 굽지 않음");
  assert.equal(bakes(),bakedBefore+2,"엔진과 노면 두 개를 구움");
  bus({moving:true,speed:9});
  const [motor,tires]=sources.slice(count);
  assert.ok(sources.length===count+2&&motor.loop&&tires.loop,"엔진과 노면이 반복으로 돎");
  const [,motorLevel,muffler,volume,stereo,out]=chain(motor);
  assert.ok(out===master&&chain(tires)[2]===muffler,"엔진·노면 → 거리 필터 → 크기 → 좌우 → 마스터");
  for(let i=0;i<24;i++)bus({moving:true,speed:9});
  const cruise=busVoice({speed:9,moving:true,proximity:fraction(1-12/62)**1.75,load:0});
  near(motor.playbackRate.value,cruise.rate,.02,"주행 회전수");near(volume.gain.value,cruise.volume,.001,"버스 크기");
  near(muffler.frequency.value,cruise.cutoff,.001,"거리 필터");assert.equal(stereo.pan.value,.2);
  near(motorLevel.gain.value,cruise.engine,.02,"엔진 크기");near(chain(tires)[1].gain.value,cruise.road,.001,"노면 크기");
  // 정류장에 서면 에어 브레이크와 문 열림, 떠나기 0.7초 전에 문 닫힘이 한 번씩.
  const cues=()=>sources.slice(count+2).filter(source=>!source.loop);
  bus({moving:false,speed:0,remaining:9000});await until(()=>cues().length>=2,"정차 신호가 없음");
  await wait(20);
  assert.equal(cues().length,2,"정차: 브레이크와 문 열림");
  {
    const [brake,door]=cues(),when=ctx.currentTime;
    near(chain(brake)[1].gain.value,foleyLevels.brake*fraction(1-12/62)**1.75,.001,"브레이크 크기");
    assert.ok(Math.abs(brake.at-when)<1e-9&&Math.abs(door.at-when-.12)<1e-9,"문은 브레이크 0.12초 뒤");
    assert.equal(chain(brake)[2].pan.value,.2,"정차 신호도 버스 쪽에서");
  }
  near(motor.playbackRate.value,1,.001,"공회전");
  for(let i=0;i<20;i++)bus({moving:false,speed:0,remaining:9000-i*125});
  assert.equal(cues().length,2,"서 있는 동안 되풀이하지 않음");
  bus({moving:false,speed:0,remaining:850});await until(()=>cues().length>=3,"문 닫힘이 없음");
  assert.equal(cues().length,3,"출발 전 문 닫힘");
  assert.ok(Math.abs(cues()[2].at-ctx.currentTime-.15)<1e-9,"문 닫힘은 출발 0.7초 전에 맞춤");
  for(let i=1;i<=6;i++)bus({moving:false,speed:0,remaining:850-i*125});
  for(let i=0;i<24;i++)bus({moving:true,speed:Math.min(9,i*.4)});
  await wait(20);
  assert.equal(cues().length,3,"출발할 때 문 닫힘을 또 내지 않음");
  assert.ok(motor.playbackRate.value>1.05,"출발하며 회전수가 오름");
  // 멀어지거나 꺼지면 반복음을 멈추고 모두 뗀다.
  pass(.125);audio.bus(null);
  assert.equal(volume.gain.target,0);
  await until(()=>motor.stopped,"버스 소리가 멈추지 않음");
  assert.ok(motor.stopped&&tires.stopped&&[motor,tires,motorLevel,muffler,volume,stereo,chain(tires)[1]].every(node=>node.disconnected),"버스 소리를 멈추고 뗌");
  pass(3);

  // 비: 트인 곳과 지붕 아래 두 겹이 필요할 때만 구워지고 서로 넘어간다.
  const rainBefore=sources.length;
  const rain=(amount,covered)=>{pass(.125);audio.rain(amount,covered);};
  const dry=bakes();
  rain(.8,false);await until(()=>bakes()>dry,"빗소리를 굽지 않음");rain(.8,false);
  const [open]=sources.slice(rainBefore);
  assert.ok(sources.length===rainBefore+1&&open.loop,"트인 곳의 비 한 겹");
  near(chain(open)[1].gain.target,.8*foleyLevels.rain,.001,"빗소리 크기");
  rain(.8,true);await until(()=>bakes()>dry+1,"지붕 아래 빗소리를 굽지 않음");rain(.8,true);
  const cover=sources[rainBefore+1];
  assert.ok(sources.length===rainBefore+2&&cover.loop,"지붕 아래 한 겹이 더해짐");
  near(chain(cover)[1].gain.target,.8*foleyLevels.rainCover,.001,"지붕 아래 크기");
  assert.equal(chain(open)[1].gain.target,0,"가려지면 트인 소리는 내려감");
  rain(.5,false);
  assert.ok(chain(cover)[1].gain.target===0&&chain(open)[1].gain.target>0);
  rain(0,false);
  assert.ok(chain(open)[1].gain.target===0&&!open.stopped,"그치면 먼저 줄어듦");
  await until(()=>open.stopped,"비가 멈추지 않음");
  assert.ok([open,cover].every(source=>source.stopped&&chain(source).slice(0,2).every(node=>node.disconnected)),"비를 멈추고 뗌");

  // 종·북·물·갈매기·귀뚜라미.
  const oneShot=async(play,name,gain,spread)=>{
    pass(3);const from=sources.length;play();await until(()=>sources.length>from,name+" 소리가 나지 않음");
    await wait(30);
    const made=sources.slice(from);
    assert.ok(made.length>=1&&made.every(source=>!source.loop),name+" 소리가 나지 않음");
    if(gain!=null)near(chain(made[0])[1].gain.value,gain,spread,name+" 크기");
    return made;
  };
  {
    // 늦었는지는 저마다 제자리(부른 때 + 미룬 시간)에 견준다. 버스 종 두 음을 굽는 사이에 0.3초가 흘렀다면
    // 첫 음(0.3초 늦음)은 버리고, 둘째 음(0.26초 뒤가 제자리, 0.04초 늦음)은 바로 낸다.
    pass(3);await wait(20);
    const start=sources.length,fresh=bakes();
    audio.step("earth");                  // 방금 무언가를 구웠으므로 뒤따르는 종은 다음 틈에 굽는다
    const asked=ctx.currentTime;
    audio.chime("bus");ctx.currentTime+=.3;
    await until(()=>bakes()>=fresh+3,"늦어도 굽기는 마쳐야 함");await wait(20);
    const rung=sources.slice(start).filter(source=>chain(source)[1].gain.value===foleyLevels.bell);
    assert.ok(rung.length===1&&Math.abs(rung[0].at-asked-.3)<1e-9,"늦은 첫 음은 버리고 둘째 음만 바로: "+rung.map(source=>(source.at-asked).toFixed(3)));
  }
  const bells=await oneShot(()=>audio.chime("bus"),"버스 종",foleyLevels.bell,.001);
  assert.ok(bells.length===2&&Math.abs(bells[1].at-bells[0].at-.26)<1e-9&&bells[0].buffer!==bells[1].buffer,"두 음이 0.26초 간격으로");
  {
    // 굽는 동안 흐른 시간만큼 당겨서 제자리를 지킨다: 안내 종 네 음 가운데 둘은 아직 굽지 않았다.
    pass(3);await wait(20);
    const from=sources.length;
    audio.step("gravel");                 // 방금 무언가를 구웠으므로 뒤따르는 종은 다음 틈에 굽는다
    const asked=ctx.currentTime;
    audio.chime();ctx.currentTime+=.1;
    await until(()=>sources.length>=from+5,"안내 종 네 음이 나지 않음");
    const notes=sources.slice(from).filter(source=>chain(source)[1].gain.value===foleyLevels.bell).map(source=>source.at-asked).sort((a,b)=>a-b);
    assert.deepEqual(notes.map(at=>Math.round(at*1000)),[100,260,520,780],"늦게 구워진 음은 남은 시간만 기다림");
    // 제자리보다 0.25초 넘게 늦은 소리는 내지 않는다(구워 두기는 한다).
    pass(3);await wait(20);
    const start=sources.length,fresh=bakes();
    audio.step("sand");audio.step("snow");ctx.currentTime+=.3;
    await until(()=>bakes()>=fresh+2,"늦어도 굽기는 마쳐야 함");await wait(20);
    const between=(foleyLevels.step.sand*1.15+foleyLevels.step.snow*.85)/2;
    assert.ok(sources.length-start<=1&&sources.slice(start).every(source=>chain(source)[1].gain.value<between),"너무 늦은 눈 걸음은 내지 않음");
  }
  await oneShot(()=>audio.drum(),"북",foleyLevels.drum,.001);
  assert.equal(chain((await oneShot(()=>audio.drum(.5,-.3),"먼 북",foleyLevels.drum*.5,.001))[0])[2].pan.value,-.3,"북의 방향");
  await oneShot(()=>audio.splash(),"물",foleyLevels.splash,.151);
  await oneShot(()=>audio.gull(.5),"갈매기",foleyLevels.gull*.5,.001);
  await oneShot(()=>audio.cricket(),"귀뚜라미",foleyLevels.cricket,.301);
  {
    const from=sources.length;audio.gull(0);audio.drum(0);await wait(10);
    assert.equal(sources.length,from,"들리지 않을 크기는 내지 않음");
  }
  // 소리를 끄면 새로 내지 않고, 굽지도 않는다.
  pass(5);
  const total=sources.length,bakedTotal=bakes();
  audio.toggle();
  audio.step("sand");audio.bus({distance:5,moving:true,speed:8});audio.rain(1);audio.chime("bus");audio.drum();audio.splash();
  await wait(30);
  assert.ok(sources.length===total&&bakes()===bakedTotal,"꺼진 동안에는 아무것도 하지 않음");
  audio.toggle();pass(5);
  assert.ok(sources.every(source=>source.stopped||source.ended),"시작한 음원은 모두 멈췄거나 끝남");
  assert.ok(nodes.every(node=>node===master||node.disconnected),"마스터 말고는 모두 떼어짐");
  for(const [key,had,value] of kept)if(had)globalThis[key]=value;else delete globalThis[key];
  console.log("\n배선(가짜 AudioContext): 음원 "+sources.length+"개 시작 → 모두 멈춤·분리, 버퍼 "+bakes()+"개를 처음 쓸 때만 구움, 과거 예약 없음.");
}

if(process.argv.includes("--wav")){
  const folder=new URL("../.captures/sound/",import.meta.url);
  mkdirSync(folder,{recursive:true});
  const write=(file,data,sampleRate=rate)=>{
    const bytes=Buffer.alloc(44+data.length*2);
    bytes.write("RIFF",0);bytes.writeUInt32LE(36+data.length*2,4);bytes.write("WAVEfmt ",8);
    bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);bytes.writeUInt32LE(sampleRate,24);
    bytes.writeUInt32LE(sampleRate*2,28);bytes.writeUInt16LE(2,32);bytes.writeUInt16LE(16,34);
    bytes.write("data",36);bytes.writeUInt32LE(data.length*2,40);
    for(let i=0;i<data.length;i++)bytes.writeInt16LE(Math.round(Math.max(-1,Math.min(1,data[i]))*32767),44+i*2);
    writeFileSync(new URL(file,folder),bytes);
  };
  for(const [name,data] of baked)write(name.replaceAll("/","-")+".wav",data);
  for(const [name,data] of Object.entries(legacy))write("old-"+name+".wav",data,oldRate);
  // 들어 보는 순서는 게임과 같은 비율로 섞은 뒤, 듣기 좋게 전체를 같은 배율로 키운다.
  console.log("\n들어 보는 순서(.captures/sound/). 게임보다 키운 양:");
  for(const [file,mixed] of [["tour-footsteps.wav",stepTour(false)],["tour-footsteps-run.wav",stepTour(true)],
    ["tour-bus.wav",busVisit(false).out],["tour-bus-cabin.wav",busVisit(true).out]]){
    const boost=.7/stats(mixed).peak;
    write(file,mixed.map(v=>v*boost));
    console.log("  "+file.padEnd(26)+cell((mixed.length/rate).toFixed(1),6)+"초  +"+db(boost).toFixed(1)+"dB");
  }
  console.log("WAV "+(baked.size+Object.keys(legacy).length+4)+"개를 씀.");
}
console.log("\n효과음 "+baked.size+"개: 값·이음매·변주·음색 순서·정차 신호·크기"+(gait?"·발 디딤 신호":"")+"·걸음 규칙·배선 확인. 가장 닮은 변주의 상관 "+closest.toFixed(2)+".");
