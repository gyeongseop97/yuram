// Foley, machinery and small calls baked as plain sample data: footsteps on
// eleven surfaces, the city bus, bells, the palace drum, splashes, gulls,
// crickets and rain. Nothing here touches WebAudio or the page, so the same
// code renders in Node for the checks, and a name always bakes to the same
// samples. sound.js turns a name into an AudioBuffer the first time it plays.
export const FOLEY_RATE=24000;
const TAU=2*Math.PI;
const clamp=(x,low=0,high=1)=>Math.max(low,Math.min(high,x));

// Small seeded generator (mulberry32), keyed by the sound's own name.
function seeded(text){
  let a=2166136261;
  for(let i=0;i<text.length;i++)a=Math.imul(a^text.charCodeAt(i),16777619);
  const next=()=>{
    a=a+0x6D2B79F5|0;
    let t=Math.imul(a^a>>>15,1|a);
    t=t+Math.imul(t^t>>>7,61|t)^t;
    return ((t^t>>>14)>>>0)/4294967296;
  };
  next.range=(low,high)=>low+(high-low)*next();
  next.vary=(value,part)=>value*(1+part*(2*next()-1));
  next.whole=(low,high)=>low+Math.floor(next()*(high-low+1));
  return next;
}
function noise(length,r){
  const data=new Float32Array(length);
  for(let i=0;i<length;i++)data[i]=r()*2-1;
  return data;
}
// Zero-delay state-variable filter over a whole array, in place unless `out`
// is given. `to` glides the frequency. `lead` first runs that many seconds of
// the end through the filter, so a loop comes out in its steady state.
const kinds={low:0,band:1,high:2};
function filter(data,rate,kind,hz,q=.707,{to=hz,lead=0,out=data}={}){
  const n=data.length,k=1/q,mode=kinds[kind],glide=to!==hz;
  let s1=0,s2=0,g=0,a1=0,a2=0,a3=0;
  const tune=f=>{g=Math.tan(Math.PI*Math.min(f,rate*.47)/rate);a1=1/(1+g*(g+k));a2=g*a1;a3=g*a2;};
  tune(hz);
  for(let i=n-Math.min(n,Math.round(lead*rate));i<n;i++){
    const v3=data[i]-s2,v1=a1*s1+a2*v3,v2=s2+a2*s1+a3*v3;
    s1=2*v1-s1;s2=2*v2-s2;
  }
  for(let i=0;i<n;i++){
    if(glide&&!(i&15))tune(hz*(to/hz)**(i/n));
    const x=data[i],v3=x-s2,v1=a1*s1+a2*v3,v2=s2+a2*s1+a3*v3;
    s1=2*v1-s1;s2=2*v2-s2;
    out[i]=mode===0?v2:mode===1?k*v1:x-k*v1-v2;
  }
  return out;
}
function mix(out,rate,part,at=0,gain=1){
  const start=Math.max(0,Math.round(at*rate));
  for(let i=0,n=Math.min(part.length,out.length-start);i<n;i++)out[start+i]+=gain*part[i];
}
// Add a filtered copy of `source` without disturbing it.
function layer(out,source,rate,kind,hz,q,gain,options){
  const copy=filter(source,rate,kind,hz,q,{...options,out:new Float32Array(source.length)});
  for(let i=0;i<out.length;i++)out[i]+=gain*copy[i];
}
// Add one decaying partial, run as a two-pole resonator from its first two
// samples. `wrap` lets it ring over the end of a loop into its start.
function partial(out,rate,at,hz,decay,level,{phase=0,wrap=false,soft=0}={}){
  const fall=Math.exp(-1/(decay*rate)),turn=TAU*hz/rate,pull=2*fall*Math.cos(turn),loss=fall*fall;
  const start=Math.max(0,Math.round(at*rate)),length=out.length,n=Math.ceil(decay*7*rate);
  let before=level*Math.sin(phase-turn)/fall,now=level*Math.sin(phase);
  for(let i=0;i<n;i++){
    const index=start+i;
    if(index>=length&&!wrap)break;
    out[index%length]+=i<soft?now*(i+1)/(soft+1):now;
    const next=pull*now-loss*before;
    before=now;now=next;
  }
}

// A damped sine whose pitch settles from `from` to `to`: heel thumps, drum
// heads, and (rising) bubbles and drips.
function thump(rate,from,to,glide,decay,attack=.002){
  const n=Math.ceil((attack+decay*7)*rate),data=new Float32Array(n),edge=Math.max(1,Math.round(attack*rate));
  const fall=Math.exp(-1/(decay*rate)),settle=Math.exp(-1/(glide*rate));
  let level=1,slide=1,phase=0;
  for(let i=0;i<n;i++){
    data[i]=Math.sin(phase)*(i<edge?.5-.5*Math.cos(Math.PI*i/edge):level);
    if(i>=edge)level*=fall;
    phase+=TAU*(to+(from-to)*slide)/rate;slide*=settle;
  }
  return data;
}
// Filtered noise of unit loudness under an attack and a decay: scuffs, hisses, spray.
function hiss(rate,r,kind,hz,q,attack,decay,to=hz){
  const n=Math.ceil((attack+decay*7)*rate),data=filter(noise(n,r),rate,kind,hz,q,{to});
  const edge=Math.max(1,Math.round(attack*rate)),fall=Math.exp(-1/(decay*rate));
  let power=0,level=1;
  for(let i=0;i<n;i++)power+=data[i]*data[i];
  const scale=1/Math.sqrt(power/n||1);
  for(let i=0;i<n;i++){
    data[i]*=scale*(i<edge?.5-.5*Math.cos(Math.PI*i/edge):level);
    if(i>=edge)level*=fall;
  }
  return data;
}
// A scatter of tiny ringing clicks: grit, gravel, ice crystals, raindrops.
// `skew` above one crowds them toward the start, `power` above one makes most
// of them small.
function grit(out,rate,r,{count,from=0,span,low,high,ring=[.0003,.0012],gain=1,skew=1,power=2,wrap=false}){
  for(let k=0;k<count;k++){
    const at=from+span*r()**skew,hz=low*(high/low)**r();
    partial(out,rate,at,hz,r.range(ring[0],ring[1]),gain*r()**power,{phase:TAU*r(),wrap,soft:3});
  }
}
// Soft overlapping puffs of band-limited noise: grass blades, cloth, leaves.
function rustle(out,rate,r,{count,from,span,hz,q=.6,size=[.002,.006],gain=1}){
  const puffs=new Float32Array(Math.ceil((span+size[1])*rate));
  for(let k=0;k<count;k++){
    const start=Math.round(span*r()*rate),n=Math.round(r.range(size[0],size[1])*rate),level=r.range(.35,1);
    for(let i=0;i<n&&start+i<puffs.length;i++)puffs[start+i]+=level*(r()*2-1)*Math.sin(Math.PI*i/n)**2;
  }
  mix(out,rate,filter(puffs,rate,"band",hz,q),from,gain);
}
// The struck modes of a board, shell or panel, as [hz, level, decay].
function struck(out,rate,at,modes,gain=1,scale=1){
  for(const [hz,level,decay] of modes)partial(out,rate,at,hz*scale,decay,gain*level,{soft:Math.round(rate*.0012)});
}
// A few early reflections off hard walls, duller than the direct sound.
function room(out,rate,taps,hz){
  const dry=filter(out,rate,"low",hz,.7,{out:new Float32Array(out.length)});
  for(const [delay,level] of taps)mix(out,rate,dry,delay,level);
}
// How much sound the ear takes in, as energy: two poles at 330 Hz stand in
// for its falling sensitivity to low notes (within 3 dB of the A curve).
function heard(data,rate){
  const weighed=filter(data,rate,"high",330,.5,{out:new Float32Array(data.length)});
  let sum=0;
  for(let i=0;i<weighed.length;i++)sum+=weighed[i]*weighed[i];
  return sum/rate;
}
// Take out rumble below hearing and any offset, ease the ends of a one-shot
// to silence and set the peak; `drive` rounds off the tallest peaks first.
// With `loudness` the sound is set to that much heard energy instead, and
// `peak` is only the ceiling its tallest thumps are rounded off under.
function finish(data,rate,peak,{loop=false,drive=0,fade=.012,loudness=0}={}){
  const n=data.length;
  filter(data,rate,"high",38,.7,{lead:loop?.3:0});
  let top=0;
  if(!loop){
    const lead=Math.round(rate*.0012),tail=Math.min(n,Math.round(rate*fade));
    for(let i=0;i<lead;i++)data[i]*=i/lead;
    for(let i=0;i<tail;i++)data[n-1-i]*=.5-.5*Math.cos(Math.PI*i/tail);
  }
  if(loudness){
    const scale=Math.sqrt(loudness/(heard(data,rate)||1e-12))/peak;
    for(let i=0;i<n;i++)data[i]=peak*Math.tanh(data[i]*scale);
    return data;
  }
  for(let i=0;i<n;i++)top=Math.max(top,Math.abs(data[i]));
  const scale=1/(top||1),shape=drive?peak/Math.tanh(drive):peak;
  for(let i=0;i<n;i++)data[i]=drive?shape*Math.tanh(drive*data[i]*scale):shape*data[i]*scale;
  return data;
}

// Footsteps. Each has a heel contact and, a few hundredths of a second later,
// the roll of the sole whose colour and grain carry the surface. The low end
// is a pulse of barely more than one cycle, never a ringing note. `m` makes a
// running step harder, shorter and brighter (`lift` raises everything above
// the thump); `at` is the heel and `toe` the time the forefoot comes down.
export const stepSurfaces=["stone","asphalt","grass","earth","gravel","sand","wood","floor","snow","wet","water"];
export const stepModes={
  walk:{takes:5,hard:1,bright:1,short:1,lift:0,gap:[.02,.052],length:1},
  run:{takes:4,hard:1.3,bright:1.14,short:.74,lift:.5,gap:[.007,.018],length:.82},
  land:{takes:2,hard:1.45,bright:.94,short:1.12,lift:.15,gap:[.004,.014],length:1.12}
};
// Water thrown up by a foot or a hand: the hollow plunge, the spray breaking
// up, bubbles rising in pitch and the last drops falling back.
function splashing(out,rate,r,at,{plunge=.5,spray=1,bubbles=[7,12],pop=.16,drips=[3,6],reach=.26}){
  mix(out,rate,thump(rate,r.vary(190,.12),r.vary(110,.1),.02,.02,.006),at,plunge);
  mix(out,rate,hiss(rate,r,"low",r.vary(400,.15),.7,.006,.03),at,.44*plunge);
  mix(out,rate,hiss(rate,r,"band",r.range(1300,1700),.6,.012,r.range(.08,.12)*spray,r.range(3200,4000)),at+.003,.22);
  mix(out,rate,hiss(rate,r,"band",r.range(4200,5600),.8,.04,r.range(.1,.14)*spray),at+.025,.085);
  for(let k=r.whole(bubbles[0],bubbles[1]);k>0;k--){
    const hz=350*(1900/350)**r(),decay=.01+.016*350/hz;
    mix(out,rate,thump(rate,hz,hz*r.range(1.15,1.4),decay*1.5,decay,.002),at+.03+reach*r()**1.5,pop*r.range(.3,1));
  }
  for(let k=r.whole(drips[0],drips[1]);k>0;k--){
    const hz=r.range(1800,3800);
    mix(out,rate,thump(rate,hz,hz*1.1,.008,r.range(.005,.01),.001),at+r.range(.17,.17+reach*.8),r.range(.04,.08));
  }
}
// Crackle: noise whose level jumps every few milliseconds, as packed snow gives way.
function crackle(data,rate,r){
  let level=1,target=1,left=0;
  for(let i=0;i<data.length;i++){
    if(left--<=0){target=r.range(.2,1);left=Math.round(r.range(.002,.005)*rate);}
    level+=(target-level)*.08;
    data[i]*=level;
  }
  return data;
}
const steps={
  // Granite or concrete paving under a trainer: a tight tap, then a short gritty scuff.
  stone(o,rate,r,m,at,toe){
    mix(o,rate,thump(rate,r.vary(160,.1)*m.bright,r.vary(100,.08),.008,.01*m.short),at,.7*m.hard);
    mix(o,rate,hiss(rate,r,"low",r.vary(420,.15)*m.bright,.7,.001,.012*m.short),at,.16*m.hard);
    mix(o,rate,hiss(rate,r,"band",r.range(1700,2500)*m.bright,1.4,.0007,.0035),at,.15*m.hard);
    mix(o,rate,thump(rate,r.vary(200,.1)*m.bright,r.vary(130,.08),.008,.007*m.short),toe,r.vary(.28,.18));
    mix(o,rate,hiss(rate,r,"band",r.range(2300,3300)*m.bright,.9,.004,r.range(.016,.026)*m.short),toe,r.vary(.14,.18));
    grit(o,rate,r,{count:r.whole(4,9),from:toe,span:.05,low:2500,high:6000,ring:[.0002,.0008],gain:.14});
  },
  // Asphalt swallows the tap and leaves a dull thump with coarse grit.
  asphalt(o,rate,r,m,at,toe){
    mix(o,rate,thump(rate,r.vary(135,.1)*m.bright,r.vary(85,.08),.01,.013*m.short),at,.8*m.hard);
    mix(o,rate,hiss(rate,r,"low",r.vary(300,.15)*m.bright,.7,.0015,.016*m.short),at,.2*m.hard);
    mix(o,rate,hiss(rate,r,"band",r.range(900,1400)*m.bright,1,.001,.006),at,.08*m.hard);
    mix(o,rate,thump(rate,r.vary(160,.1)*m.bright,r.vary(105,.08),.008,.009*m.short),toe,r.vary(.33,.18));
    mix(o,rate,hiss(rate,r,"band",r.range(1200,1800)*m.bright,.8,.005,r.range(.028,.04)*m.short),toe,r.vary(.12,.18));
    grit(o,rate,r,{count:r.whole(8,14),from:Math.max(at,toe-.01),span:.075,low:1500,high:4200,ring:[.0003,.0011],gain:.12});
  },
  // Lawn: a soft thud, the swish of the sole through the blades and their rustle.
  grass(o,rate,r,m,at,toe){
    mix(o,rate,thump(rate,r.vary(100,.1)*m.bright,r.vary(66,.08),.014,.016*m.short,.005),at,.55*m.hard);
    mix(o,rate,hiss(rate,r,"low",r.vary(240,.15),.7,.004,.022*m.short),at,.18*m.hard);
    const swish=hiss(rate,r,"band",r.range(1500,2100)*m.bright,.55,.02,r.range(.04,.06)*m.short);
    mix(o,rate,filter(swish,rate,"low",3000),at+.004,r.vary(.14,.18));
    rustle(o,rate,r,{count:r.whole(8,14),from:at+.008,span:.11*m.short,hz:2200*m.bright,gain:.1});
    mix(o,rate,thump(rate,r.vary(115,.1),r.vary(82,.08),.012,.011*m.short,.004),toe,.18);
    mix(o,rate,hiss(rate,r,"band",r.range(1500,2000),.6,.012,.035*m.short),toe,r.vary(.08,.2));
  },
  // A packed dirt path: a duller thud than stone, loose soil shifting under the sole.
  earth(o,rate,r,m,at,toe){
    mix(o,rate,thump(rate,r.vary(115,.1)*m.bright,r.vary(72,.08),.012,.015*m.short,.003),at,.8*m.hard);
    mix(o,rate,hiss(rate,r,"low",r.vary(260,.15)*m.bright,.7,.002,.02*m.short),at,.22*m.hard);
    mix(o,rate,hiss(rate,r,"low",750*m.bright,.7,.002,.011),at,.1*m.hard);
    mix(o,rate,thump(rate,r.vary(125,.1)*m.bright,r.vary(88,.08),.01,.011*m.short,.003),toe,r.vary(.3,.18));
    mix(o,rate,hiss(rate,r,"band",r.range(800,1300)*m.bright,.7,.008,r.range(.035,.05)*m.short),toe,r.vary(.11,.18));
    grit(o,rate,r,{count:r.whole(6,12),from:at+.004,span:.09,low:1200,high:3800,ring:[.0005,.0018],gain:.16,power:2.5});
  },
  // Gravel: stones crunching and knocking together through the whole step.
  gravel(o,rate,r,m,at,toe){
    mix(o,rate,thump(rate,r.vary(115,.1)*m.bright,r.vary(72,.08),.012,.014*m.short),at,.4*m.hard);
    mix(o,rate,hiss(rate,r,"band",r.range(500,800),.8,.004,.035*m.short),at,.12*m.hard);
    grit(o,rate,r,{count:r.whole(18,26),from:at,span:.07,skew:1.6,low:1400,high:6500,ring:[.0002,.0014],gain:.5*m.hard,power:2.2});
    grit(o,rate,r,{count:r.whole(14,22),from:toe,span:.1*m.short,skew:1.4,low:1400,high:6500,ring:[.0002,.0014],gain:.42,power:2.2});
    grit(o,rate,r,{count:r.whole(3,5),from:at,span:toe-at+.07,low:700,high:1600,ring:[.002,.004],gain:.28,power:1});
    mix(o,rate,thump(rate,r.vary(135,.1),r.vary(92,.08),.01,.01*m.short),toe,.2);
  },
  // Dry sand gives under the foot with a soft, darkening "shh".
  sand(o,rate,r,m,at,toe){
    mix(o,rate,thump(rate,r.vary(86,.1)*m.bright,r.vary(56,.08),.018,.02*m.short,.008),at,.6*m.hard);
    mix(o,rate,hiss(rate,r,"low",r.vary(220,.15),.7,.006,.025*m.short),at,.16*m.hard);
    mix(o,rate,hiss(rate,r,"low",r.range(2200,2600)*m.bright,.6,.025,r.range(.05,.07)*m.short,r.range(900,1100)),at,r.vary(.2,.15));
    grit(o,rate,r,{count:r.whole(16,24),from:at+.005,span:.12*m.short,low:2000,high:5000,ring:[.0002,.0006],gain:.05,power:1.5});
    mix(o,rate,hiss(rate,r,"band",r.range(1100,1500),.6,.015,.04*m.short),toe+.012,r.vary(.09,.2));
    mix(o,rate,thump(rate,r.vary(95,.1),r.vary(65,.08),.016,.014*m.short,.006),toe,.18);
  },
  // Deck boards and floorboards: the hollow knock of the plank's own modes.
  wood(o,rate,r,m,at,toe){
    // No two boards are tuned alike, and the ball of the foot lands nearer a joist than the heel.
    const plank=[[96,.3,.04],[172,1,.036],[248,.7,.03],[395,.35,.02],[610,.18,.012]]
      .map(([hz,level,decay])=>[r.vary(hz,.07),level*r.range(.7,1.2),decay*m.short]);
    struck(o,rate,at,plank,.3*m.hard);
    mix(o,rate,thump(rate,r.vary(150,.1)*m.bright,r.vary(100,.08),.008,.009*m.short),at,.35*m.hard);
    mix(o,rate,hiss(rate,r,"low",r.vary(700,.15),.7,.001,.012*m.short),at,.12*m.hard);
    mix(o,rate,hiss(rate,r,"band",r.range(1300,1900)*m.bright,1.6,.0007,.004),at,.1*m.hard);
    struck(o,rate,toe,plank,r.vary(.14,.2),r.range(1.04,1.1));
    mix(o,rate,hiss(rate,r,"band",r.range(1700,2200)*m.bright,1.5,.0007,.003),toe,.05);
  },
  // A hard indoor floor: a clean tap with no grit, and the room answering.
  floor(o,rate,r,m,at,toe){
    mix(o,rate,thump(rate,r.vary(150,.1)*m.bright,r.vary(105,.08),.008,.009*m.short),at,.65*m.hard);
    mix(o,rate,hiss(rate,r,"low",r.vary(480,.15)*m.bright,.7,.001,.008),at,.12*m.hard);
    mix(o,rate,hiss(rate,r,"band",r.range(2000,2800)*m.bright,1.8,.0006,.003),at,.17*m.hard);
    mix(o,rate,thump(rate,r.vary(185,.1)*m.bright,r.vary(128,.08),.008,.007*m.short),toe,r.vary(.28,.18));
    mix(o,rate,hiss(rate,r,"band",r.range(2600,3600)*m.bright,1.3,.002,.012*m.short),toe,r.vary(.1,.18));
    room(o,rate,[[.011,.2],[.0185,.15],[.027,.11],[.0385,.08],[.053,.055],[.071,.035]],2400);
  },
  // Packed snow: a slow squeaking crunch with ice crystals breaking.
  snow(o,rate,r,m,at,toe){
    mix(o,rate,thump(rate,r.vary(95,.1)*m.bright,r.vary(62,.08),.016,.018*m.short,.008),at,.4*m.hard);
    mix(o,rate,crackle(hiss(rate,r,"band",r.range(850,1050)*m.bright,.8,.015,r.range(.06,.08)*m.short),rate,r),at,.24*m.hard);
    mix(o,rate,hiss(rate,r,"band",r.range(1250,1500),7,.025,.05*m.short,r.range(900,1100)),at+.006,.08);
    grit(o,rate,r,{count:r.whole(22,34),from:at+.005,span:.15*m.short,low:1200,high:3600,ring:[.0004,.0015],gain:.2});
    mix(o,rate,crackle(hiss(rate,r,"band",r.range(950,1250),.8,.01,.04*m.short),rate,r),toe+.025*m.short,.12);
    filter(o,rate,"low",4200);
  },
  // Rain-wet paving: the slap of the sole, a thin spray and a drop or two.
  wet(o,rate,r,m,at,toe){
    mix(o,rate,thump(rate,r.vary(150,.1)*m.bright,r.vary(95,.08),.008,.011*m.short),at,.6*m.hard);
    mix(o,rate,hiss(rate,r,"low",r.vary(420,.15),.7,.001,.012),at,.14*m.hard);
    mix(o,rate,hiss(rate,r,"band",r.range(2600,3400)*m.bright,1.1,.001,.012),at,.17*m.hard);
    mix(o,rate,hiss(rate,r,"low",520,.7,.008,.03),at+.004,.1);
    mix(o,rate,thump(rate,r.vary(190,.1)*m.bright,r.vary(122,.08),.008,.008*m.short),toe,r.vary(.25,.18));
    mix(o,rate,hiss(rate,r,"band",r.range(3800,4800),.7,.008,r.range(.035,.05)*m.short),toe,r.vary(.11,.18));
    for(let k=r.whole(2,4);k>0;k--){
      const hz=r.range(1400,3200);
      mix(o,rate,thump(rate,hz,hz*1.12,.01,r.range(.006,.012),.001),toe+r.range(.02,.1),r.range(.06,.14));
    }
  },
  // Ankle-deep wading.
  water(o,rate,r,m,at){
    splashing(o,rate,r,at,{plunge:.5*m.hard,spray:m.short,bubbles:[3,6],pop:.09,drips:[2,4]});
  }
};
const STEP_LOUDNESS=4e-4;
const stepSeconds={stone:.17,asphalt:.2,grass:.24,earth:.22,gravel:.27,sand:.27,wood:.3,floor:.26,snow:.3,wet:.27,water:.46};
function footstep(name,rate){
  const [,surface,take]=name.split("/"),mode=take.replace(/\d+$/,""),base=stepModes[mode],r=seeded(name);
  // No two steps come down alike: each take is a little harder or softer, crisper or duller.
  const m={...base,hard:base.hard*r.range(.78,1.18),short:base.short*r.range(.82,1.2),bright:base.bright*r.range(.92,1.09)};
  const out=new Float32Array(Math.ceil(rate*stepSeconds[surface]*m.length));
  if(mode==="land"){
    // Both feet come down a moment apart under the whole weight of the body.
    const second=r.range(.006,.022);
    steps[surface](out,rate,r,m,0,r.range(m.gap[0],m.gap[1]));
    steps[surface](out,rate,r,m,second,second+r.range(m.gap[0],m.gap[1]));
    mix(out,rate,thump(rate,r.vary(78,.08),r.vary(54,.08),.02,.022,.006),.002,.5);
  }else steps[surface](out,rate,r,m,0,r.range(m.gap[0],m.gap[1]));
  if(m.lift)layer(out,out,rate,"high",1200,.7,m.lift);
  // Every take leaves equally loud to the ear, however much of it is thump, so
  // that the levels in the game alone decide how loud each kind of ground is.
  return finish(out,rate,.85,{loudness:STEP_LOUDNESS});
}

// The bus. One engine turn of a six-cylinder diesel is two crank revolutions
// and six firings; near 650 rpm that is about 32 firings a second. No two
// cylinders fire alike, which is what gives an idling diesel its lope at half
// the crank speed. The pulses ring the exhaust and the bodywork, and each
// ignition knocks. The loop is a whole number of turns and is filtered in its
// steady state, so it repeats without a seam. The long bakes are generators:
// each `yield` is a place where the page may draw a frame before going on.
function* busEngine(rate){
  const r=seeded("bus/engine"),turn=Math.round(rate*.1846),turns=14,n=turn*turns;
  const bang=new Float32Array(n),knock=new Float32Array(n);
  const cylinders=[1,.62,1.12,.55,.9,.74];
  for(let c=0;c<turns;c++)for(let k=0;k<6;k++){
    // The idle hunts slowly and every firing differs a little from the last.
    const power=cylinders[k]*(1+.06*Math.sin(TAU*2*(c+k/6)/turns)+.07*(r()-.5));
    // Half a firing late, so that the loop turns over in the lull between two of them.
    const start=Math.round((c+(k+.5)/6)*turn+(r()-.5)*rate*.0007);
    for(let i=0,span=Math.round(rate*.014);i<span;i++){
      const t=i/rate/.0012;
      bang[(start+i)%n]+=power*t*Math.exp(1-t);
    }
    for(let i=0,span=Math.round(rate*.012);i<span;i++)
      knock[(start+i)%n]+=power*power*(r()*2-1)*Math.exp(-i/rate/.0026)*Math.min(1,i/2);
  }
  yield;
  const out=new Float32Array(n),lead={lead:.4};
  for(const [hz,q,gain] of [[63,3,.9],[96,4,.85],[128,5,.6],[171,4,.5],[236,3,.45],[340,2.4,.28],[520,2,.12]]){
    layer(out,bang,rate,"band",hz,q,gain,lead);yield;
  }
  layer(out,bang,rate,"low",90,.7,.45,lead);yield;
  for(const [hz,q,gain] of [[1150,2.2,.75],[2250,2.6,.45],[3500,2,.14]]){
    layer(out,knock,rate,"band",hz,q,gain,lead);yield;
  }
  // Gear train, fan and alternator: a steady bed under the firing.
  const bed=noise(n,r);
  layer(out,bed,rate,"band",430,.7,.05,lead);yield;
  layer(out,bed,rate,"band",2700,.8,.016,lead);yield;
  return finish(out,rate,.84,{loop:true,drive:1.2});
}
// Tyres on the road: a broad roar that swells and thins a little as the tread turns.
function* busRoad(rate){
  const r=seeded("bus/road"),n=Math.round(rate*2.6),bed=noise(n,r),out=new Float32Array(n),lead={lead:.4};
  yield;
  layer(out,bed,rate,"band",260,.6,1,lead);yield;
  layer(out,bed,rate,"band",800,.7,.6,lead);yield;
  layer(out,bed,rate,"band",1900,.8,.16,lead);yield;
  filter(out,rate,"low",3400,.7,lead);
  for(let i=0;i<n;i++)out[i]*=1+.12*Math.sin(TAU*2*i/n)+.08*Math.sin(TAU*5*i/n+1.3);
  yield;
  return finish(out,rate,.8,{loop:true,drive:1.4});
}
// Air let out of the brake chambers: a pop, then a hiss that falls away.
function* busBrake(rate){
  const r=seeded("bus/brake"),n=Math.round(rate*.85),out=new Float32Array(n);
  const air=filter(noise(n,r),rate,"band",5200,.7,{to:3000});
  yield;
  const sharp=filter(noise(n,r),rate,"high",2600,.7);
  let flutter=1,target=1;
  for(let i=0;i<n;i++){
    const t=i/rate;
    if(i%300===0)target=r.range(.86,1.14);
    flutter+=(target-flutter)*.01;
    out[i]=(air[i]+.5*sharp[i])*flutter*Math.min(1,t/.005)*(.55*Math.exp(-t/.05)+.45*Math.exp(-t/.19))*.3;
  }
  yield;
  mix(out,rate,thump(rate,240,150,.008,.008),0,.3);
  mix(out,rate,hiss(rate,r,"low",1800,.7,.0006,.004),0,.2);
  mix(out,rate,hiss(rate,r,"band",6000,1,.1,.12),.25,.04);
  return finish(out,rate,.8,{fade:.05});
}
// Pneumatic doors: the valve, the panels travelling, and the stop they meet.
// The panels take 0.65 s to open and 0.7 s to close, as the bus model draws them.
function* busDoor(rate,closing){
  const r=seeded(closing?"bus/door-close":"bus/door-open"),n=Math.round(rate*(closing?.92:.84)),out=new Float32Array(n);
  const stop=closing?.66:.6,travel=noise(n,r),slide=new Float32Array(n);
  mix(out,rate,hiss(rate,r,"band",r.range(3600,4200),.8,.008,.07),0,.16);
  layer(slide,travel,rate,"band",230,1.1,1);yield;
  layer(slide,travel,rate,"band",620,1,.4);yield;
  for(let i=0;i<n;i++){
    const t=i/rate-.05;
    out[i]+=.07*slide[i]*clamp(t/.06)*clamp((stop-.02-t)/.08);
  }
  grit(out,rate,r,{count:12,from:.08,span:stop-.14,low:600,high:1800,ring:[.001,.003],gain:.1,power:1.3});
  if(closing){
    // The panels meet: a soft thud on the rubber seals, the leaves rattling once.
    mix(out,rate,thump(rate,112,70,.012,.026),stop,.9);
    mix(out,rate,hiss(rate,r,"low",340,.7,.002,.03),stop,.3);
    mix(out,rate,hiss(rate,r,"band",1100,1,.0007,.007),stop,.13);
    mix(out,rate,hiss(rate,r,"low",900,.7,.004,.035),stop,.14);
    struck(out,rate,stop,[[270,.6,.04],[430,.4,.03],[690,.2,.018]],.16);
    mix(out,rate,thump(rate,125,85,.01,.016),stop+.075,.22);
  }else{
    mix(out,rate,thump(rate,135,90,.01,.018),stop,.5);
    mix(out,rate,hiss(rate,r,"low",380,.7,.002,.02),stop,.16);
    mix(out,rate,hiss(rate,r,"band",1400,1.2,.0007,.006),stop,.1);
    struck(out,rate,stop,[[310,.5,.028],[520,.3,.02]],.12);
  }
  return finish(out,rate,.8,{fade:.03});
}

// A small struck bell for the stop chimes: a few inharmonic partials, each
// with a quieter, slightly detuned twin so the tail shimmers instead of
// sitting still, and the soft knock of the striker.
function* bell(rate,hz){
  const r=seeded("bell/"+hz),n=Math.round(rate*1.7),out=new Float32Array(n);
  for(const [ratio,level,decay] of [[1,1,.46],[2,.2,.3],[2.76,.5,.2],[5.4,.22,.085],[8.93,.07,.045]]){
    const pitch=hz*ratio;
    if(pitch>rate*.44)continue;
    partial(out,rate,0,pitch,decay,level);
    partial(out,rate,0,pitch+r.range(.7,1.9),decay,.2*level);
    yield;
  }
  for(let i=0,attack=Math.round(rate*.002);i<attack;i++)out[i]*=i/attack;
  mix(out,rate,hiss(rate,r,"low",2600,.7,.0006,.004),0,.25);
  return finish(out,rate,.8,{fade:.2});
}
// The palace guard's buk, a large barrel drum: the head's thump falling in
// pitch, its upper modes for the body of the note, the stick on the hide,
// the wooden shell, and the gate wall answering. The three takes are a full
// stroke in the middle of the head, a lighter one, and one nearer the rim.
function* drum(rate,name){
  const r=seeded(name),n=Math.round(rate*1.05),out=new Float32Array(n);
  const [head,rest,force,rim]=[[94,60,1,.62],[88,57.5,.78,.5],[99,62.5,.92,.86]][Number(name.at(-1))];
  mix(out,rate,thump(rate,head,rest,.05,.22,.004),0,1);yield;
  mix(out,rate,thump(rate,head*1.59,rest*1.59,.04,.14,.003),0,rim);yield;
  mix(out,rate,thump(rate,head*2.14,rest*2.14,.03,.09,.002),0,rim*.58);
  mix(out,rate,thump(rate,head*2.65,rest*2.65,.03,.055,.002),0,rim*.32);
  mix(out,rate,hiss(rate,r,"band",r.range(1600,2300),1.2,.0006,.005),0,.16*force);
  mix(out,rate,hiss(rate,r,"band",700,1.5,.001,.012),0,.16*force);
  struck(out,rate,0,[[238,.3,.06],[402,.2,.04],[655,.1,.025]],force,r.vary(1,.03));
  mix(out,rate,hiss(rate,r,"low",260,.7,.004,.09),0,.14);
  yield;
  room(out,rate,[[.092,.13],[.171,.06]],1200);
  return finish(out,rate,.86*force,{drive:1.3,fade:.08});
}
function splash(name,rate){
  const r=seeded(name),out=new Float32Array(Math.round(rate*.4));
  splashing(out,rate,r,0,{plunge:.28,spray:.72,bubbles:[4,8],drips:[2,5],reach:.2});
  return finish(out,rate,.8,{drive:1.1,fade:.03});
}
// A gull: a reedy, harmonic-rich voice through two nasal formants, each note
// rising quickly and falling away ("kee-ow"), with a fast tremor in the throat.
function* gull(rate,name){
  const r=seeded(name),take=Number(name.at(-1));
  const notes=[[[0,.62,1]],[[0,.3,1.04],[.39,.44,.95]],[[0,.21,1.05],[.28,.21,1],[.56,.26,.93]]][take];
  const n=Math.round(rate*(notes.at(-1)[0]+notes.at(-1)[1]+.08)),voice=new Float32Array(n);
  const top=r.range(790,900),tremor=r.range(22,29);
  for(const [at,length,pitch] of notes){
    let phase=r(),half=r();
    const start=Math.round(at*rate),span=Math.round(length*rate),peak=top*pitch;
    for(let i=0;i<span&&start+i<n;i++){
      const u=i/span,t=i/rate;
      // Up to the peak in the first fifth, a slow sag, then the falling "ow".
      const contour=u<.2?.8+.2*Math.sin(Math.PI*u/.4):u<.55?1-.12*(u-.2)/.35:.88-.3*((u-.55)/.45)**1.4;
      const hz=peak*contour*(1+.022*Math.sin(TAU*tremor*t));
      const step=hz/rate;
      phase=(phase+step)%1;half=(half+step/2)%1;
      let saw=2*phase-1;
      if(phase<step){const x=phase/step;saw-=x+x-x*x-1;}
      else if(phase>1-step){const x=(phase-1)/step;saw-=x*x+x+x+1;}
      // Loudest on the peak of the note, thinning as the pitch falls away.
      const swell=Math.min(1,u/.06)*(u<.3?1:Math.max(0,1-(u-.3)/.7)**1.25);
      voice[start+i]=swell*(.8+.2*Math.sin(TAU*tremor*t+1))*(saw+.22*Math.sin(TAU*half)+.05*(r()*2-1));
    }
    yield;
  }
  const out=new Float32Array(n);
  // The mouth passes little of the note itself: the second to fourth harmonics carry the call.
  layer(out,voice,rate,"band",r.range(1650,1850),4,1);yield;
  layer(out,voice,rate,"band",r.range(2700,2950),5,.9);yield;
  layer(out,voice,rate,"band",3900,4,.25);
  for(let i=0;i<n;i++)out[i]+=.05*voice[i];
  return finish(filter(out,rate,"high",700,.7),rate,.8,{fade:.03});
}
// A field cricket: chirps of three or four short pulses of an almost pure tone.
function cricket(name,rate){
  const r=seeded(name),carrier=r.range(4300,4900),chirps=r.whole(3,5),pulses=r.whole(3,4);
  const period=r.range(.032,.038),spacing=r.range(.36,.48),span=.021;
  const out=new Float32Array(Math.round(rate*((chirps-1)*spacing+pulses*period+.06)));
  for(let c=0;c<chirps;c++){
    const loud=r.range(.7,1);
    for(let p=0;p<pulses;p++){
      const start=Math.round((c*spacing+p*period+r.range(0,.002))*rate),level=loud*[.55,.85,1,.9][p];
      for(let i=0,count=Math.round(span*rate);i<count&&start+i<out.length;i++){
        const u=i/count,t=i/rate,phase=TAU*carrier*(t-.015*t*u);
        out[start+i]+=level*(4*u*(1-u))**.8*(Math.sin(phase)+.07*Math.sin(2*phase));
      }
    }
  }
  return finish(out,rate,.8,{fade:.01});
}
// Open rain: the wash of far drops, the patter of near ones, and now and then
// a heavy drop close by.
function* rainOpen(rate){
  const r=seeded("rain/open"),n=rate*4,bed=noise(n,r),out=new Float32Array(n),lead={lead:.3};
  yield;
  layer(out,bed,rate,"high",1100,.7,.16,lead);yield;
  layer(out,bed,rate,"band",1500,.5,.1,lead);yield;
  filter(out,rate,"low",8200,.7,lead);
  for(let i=0;i<n;i++)out[i]*=1+.1*Math.sin(TAU*2*i/n)+.07*Math.sin(TAU*3*i/n+1.7);
  yield;
  for(let part=0;part<4;part++){
    grit(out,rate,r,{count:210,from:part,span:1,low:2200,high:9000,ring:[.00012,.0006],gain:.75,power:2.6,wrap:true});
    grit(out,rate,r,{count:9,from:part,span:1,low:900,high:2400,ring:[.001,.0025],gain:.6,power:1.4,wrap:true});
    yield;
  }
  return finish(out,rate,.8,{loop:true,drive:1.2});
}
// Rain heard from under an umbrella or an awning: the downpour dulled, drops
// tapping the canopy overhead and a slow drip from its edge.
function* rainCover(rate){
  const r=seeded("rain/cover"),n=rate*4,out=new Float32Array(n),lead={lead:.3};
  const far=filter(noise(n,r),rate,"low",900,.6,lead);
  yield;
  layer(out,far,rate,"low",700,.6,.5,lead);yield;
  for(let k=0;k<22*4;k++){
    // Taut cloth answers each drop with a dull tap of its own pitch.
    const at=r()*4,hz=r.range(180,420),level=.9*r()**1.8;
    partial(out,rate,at,hz,r.range(.006,.014),level,{wrap:true,soft:60});
    partial(out,rate,at,hz*2.3,.004,.3*level,{wrap:true,soft:40});
  }
  yield;
  for(let k=0;k<5;k++){
    const at=(k+r.range(.1,.9))/5*4,hz=r.range(150,230);
    partial(out,rate,at,hz,.028,.6,{wrap:true,soft:50});
    partial(out,rate,at+.004,r.range(1100,1500),.008,.16,{wrap:true,soft:20});
  }
  return finish(out,rate,.8,{loop:true,drive:1.1});
}

// Every sound by name. A baker either returns its samples at once or is a
// generator that yields between stages and returns them at the end.
const bakers=new Map(),loops=new Set(["bus/engine","bus/road","rain/open","rain/cover"]);
for(const surface of stepSurfaces)for(const [mode,{takes}] of Object.entries(stepModes))
  for(let take=0;take<takes;take++)bakers.set("step/"+surface+"/"+mode+take,footstep);
bakers.set("bus/engine",(name,rate)=>busEngine(rate));
bakers.set("bus/road",(name,rate)=>busRoad(rate));
bakers.set("bus/brake",(name,rate)=>busBrake(rate));
bakers.set("bus/door-open",(name,rate)=>busDoor(rate,false));
bakers.set("bus/door-close",(name,rate)=>busDoor(rate,true));
export const bellNotes=[523,659,784,988];
for(const hz of bellNotes)bakers.set("bell/"+hz,(name,rate)=>bell(rate,hz));
export const foleyTakes={drum:3,splash:4,gull:3,cricket:3};
for(const [kind,bake] of [["drum",(name,rate)=>drum(rate,name)],["splash",splash],["gull",(name,rate)=>gull(rate,name)],["cricket",cricket]])
  for(let take=0;take<foleyTakes[kind];take++)bakers.set(kind+"/"+take,bake);
bakers.set("rain/open",(name,rate)=>rainOpen(rate));
bakers.set("rain/cover",(name,rate)=>rainCover(rate));
export const foleyNames=[...bakers.keys()];
export const isFoleyLoop=name=>loops.has(name);
// The stages of one bake, for a caller that wants to spread it over frames:
// call next() until done, and `value` is then the samples.
export function* foleyStages(name,rate=FOLEY_RATE){
  const bake=bakers.get(name);
  if(!bake)throw new RangeError("Unknown foley sound: "+name);
  const result=bake(name,rate);
  return result instanceof Float32Array?result:yield* result;
}
export function bakeFoley(name,rate=FOLEY_RATE){
  const stages=foleyStages(name,rate);
  for(;;){
    const stage=stages.next();
    if(stage.done)return stage.value;
  }
}

// The levels the game plays these at, kept here so that the offline listening
// tour mixes exactly what the page does. Footsteps are all baked equally loud,
// so `step` is also how loud each kind of ground is beside the others. A step
// is about 1.5 dB under the old one: every footfall now sounds, which is 1.7
// times as many steps, and the walk as a whole should be no louder than it was.
export const foleyLevels={
  step:{stone:.045,asphalt:.042,grass:.038,earth:.039,gravel:.06,sand:.035,wood:.045,floor:.045,snow:.056,wet:.05,water:.071},
  run:1.1,land:1.6,
  bus:.15,road:.22,brake:.13,door:.12,
  bell:.11,drum:.085,splash:.027,gull:.047,cricket:.013,rain:.2,rainCover:.07
};
// A take other than the one last heard under `key`.
export function foleyTake(memory,key,count,random=Math.random){
  let take=Math.floor(random()*count);
  if(take===memory[key])take=(take+1+Math.floor(random()*(count-1)))%count;
  return memory[key]=take;
}
// Which take to play for a footfall: never the one just heard on that ground,
// with a little spread in pitch and force, and each foot slightly to its side.
export function stepTake(memory,surface,{running=false,landing=0,foot=0,gain=1}={},random=Math.random){
  const ground=Object.hasOwn(foleyLevels.step,surface)?surface:"stone";
  const mode=landing?"land":running?"run":"walk",key=ground+"/"+mode;
  const take=foleyTake(memory,key,stepModes[mode].takes,random);
  const force=landing?foleyLevels.land*(.75+.5*clamp(landing)):running?foleyLevels.run:1;
  return {name:"step/"+key+take,gain:foleyLevels.step[ground]*force*gain*(.85+.3*random()),
    rate:.94+.12*random(),pan:landing?0:foot?-.06:.06};
}
// How hard the bus engine is pulling (0 to 1), from how its speed has been
// changing between one look and the next. `track` keeps the last look.
export function busLoad(track,speed,moving,now){
  const dt=now-track.loadAt;
  if(!(dt>0&&dt<1)){track.loadAt=now;track.speed=speed;return track.load=0;}
  if(dt<.04)return track.load;
  const pull=moving?clamp((speed-track.speed)/dt/1.5):0;
  track.load+=(pull-track.load)*(1-Math.exp(-dt/.3));
  track.loadAt=now;track.speed=speed;
  return track.load;
}
// How the engine, the road noise and the filter between the bus and the ear
// are set for one moment. Under load the revs climb through three gears;
// otherwise they follow the speed.
export function busVoice({speed=0,moving=false,inside=false,proximity=1,load=0}){
  const v=moving&&speed>0?speed:0,pace=clamp(v/13),effort=moving?clamp(load):0;
  const cruise=1+.62*clamp(v/12)**.8;
  const pull=v<3.6?1.05+.75*v/3.6:v<7.6?1.28+.5*(v-3.6)/4:1.36+.4*clamp((v-7.6)/5.4);
  return {
    rate:cruise+(pull-cruise)*effort,
    engine:(inside?1.2:1)*(.66+.16*pace+.34*effort),
    road:foleyLevels.road*pace**1.25,
    roadRate:.78+.5*pace,
    // The cabin keeps the rumble and loses the clatter; distance dulls a bus outside.
    cutoff:inside?420+180*pace:900+3600*clamp(proximity)**.6,
    volume:foleyLevels.bus*(inside?.85:clamp(proximity))
  };
}
// Brake and door cues from the changes in one bus's state, as {name, delay,
// gain}. `track` remembers what was last heard. A change of state is accepted
// at most every 1.2 s, so late or repeated packets cannot rattle the cues
// off, and a different vehicle taking over as the nearest one is not mistaken
// for a stop. Cues too far away to hear are left out.
export function busCues(track,{id=0,moving=false,speed=0,remaining=null,proximity=1,inside=false},now){
  const cues=[];
  if(track.id!==id||!(now-track.at<=1))
    Object.assign(track,{id,moving,rolling:moving&&speed>1,shut:moving,changed:-Infinity,hissed:-Infinity});
  track.at=now;
  // The doors start to close 0.7 s before the timetable lets the bus go.
  if(!moving&&!track.moving&&!track.shut&&Number.isFinite(remaining)&&remaining<=900){
    track.shut=true;
    cues.push({name:"bus/door-close",delay:Math.max(0,(remaining-700)/1000)});
  }
  const rolling=moving&&speed>(track.rolling?.15:1);
  let hiss=moving&&track.moving&&track.rolling&&!rolling;   // halted on the road, at a crossing
  track.rolling=rolling;
  if(moving!==track.moving&&now-track.changed>=1.2){
    track.moving=moving;track.changed=now;
    if(moving){
      if(!track.shut)cues.push({name:"bus/door-close",delay:0});
      track.shut=true;
    }else{
      track.shut=false;hiss=true;
      cues.push({name:"bus/door-open",delay:.12});
    }
  }
  if(hiss&&now-track.hissed>=1.2){track.hissed=now;cues.unshift({name:"bus/brake",delay:0});}
  // From a seat the brake valves are under the floor and the doors a few rows away.
  for(const cue of cues)cue.gain=clamp(proximity)*(cue.name==="bus/brake"?foleyLevels.brake*(inside?.5:1):foleyLevels.door*(inside?.85:1));
  return cues.filter(cue=>cue.gain>=.004);
}
