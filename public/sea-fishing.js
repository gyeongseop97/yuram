import {dock,inWater,shore} from "./pohang-layout.js";
import {inCoastSpace,seaPoint} from "./region-coordinates.js";

export const fishingDock={x:dock.x-3,z:dock.z+1};
export const fishSpecies=[
  {name:"멸치",min:8,max:17,weight:13},
  {name:"전갱이",min:13,max:38,weight:15},
  {name:"망둑어",min:11,max:27,weight:13},
  {name:"고등어",min:20,max:47,weight:13},
  {name:"보리멸",min:14,max:31,weight:12},
  {name:"볼락",min:17,max:37,weight:11},
  {name:"쥐노래미",min:21,max:51,weight:9},
  {name:"감성돔",min:25,max:57,weight:7},
  {name:"광어",min:30,max:84,weight:5},
  {name:"농어",min:35,max:97,weight:4},
  {name:"삼치",min:40,max:106,weight:3},
  {name:"방어",min:45,max:120,weight:2}
];
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

export function rollFish(random=Math.random,zone=1){
  const weights=fishSpecies.map(fish=>fish.weight*(zone===1?1:zone===2?(.5+fish.max/65):(1.6-fish.max/90)));
  const totalWeight=weights.reduce((sum,weight)=>sum+weight,0);
  let selection=random()*totalWeight;
  const species=fishSpecies.find((fish,index)=>(selection-=weights[index])<0)??fishSpecies.at(-1);
  const size=Math.round(species.min+(species.max-species.min)*random()**[2.15,1.35,.76][zone]);
  return {name:species.name,size};
}

export const fishingPhases=["ready","windup","cast","wait","bite","fight","caught","miss"];
const castReach=26;
const wrap=degrees=>((degrees%360)+360)%360;

// A cheap proximity hint for an unequipped walker. The actual cast always
// checks the water along the player's chosen ray, including piers and inlets.
export function nearFishingWater(p){
  if(p.x<Math.min(shore(p.z-26),shore(p.z),shore(p.z+26))-52)return false;
  for(const distance of [8,17,24]){
    for(let i=0;i<16;i++){
      const angle=i*Math.PI/8;
      if(inWater({x:p.x+Math.cos(angle)*distance,z:p.z+Math.sin(angle)*distance}))return true;
    }
  }
  return false;
}
export function validFishingPose(avatar){
  const f=avatar.fishing;
  if(f==null)return true;
  const foot=seaPoint(avatar);
  const localPoint=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&Math.hypot(x-f.fromX,z-f.fromZ)<=castReach+1;
  return inCoastSpace(avatar)&&avatar.coast?.mode==="walk"&&avatar.secondItem?.kind==="fishingRod"&&
    Math.hypot(f.fromX-foot.x,f.fromZ-foot.z)<1&&
    fishingPhases.includes(f.phase)&&Number.isFinite(f.at)&&Number.isFinite(f.twitch)&&
    localPoint(f.x,f.z)&&localPoint(f.fromX,f.fromZ)&&localPoint(f.fishX,f.fishZ)&&
    (!["cast","wait","bite","fight"].includes(f.phase)||inWater(f)&&inWater({x:f.fishX,z:f.fishZ}))&&
    [f.tension,f.charge].every(v=>Number.isFinite(v)&&v>=0&&v<=1)&&
    Number.isFinite(f.bearing)&&f.bearing>=0&&f.bearing<=360&&Number.isFinite(f.pull)&&Math.abs(f.pull)<=1&&
    Number.isFinite(f.size)&&f.size>=0&&f.size<=120&&typeof f.reel==="boolean"&&typeof f.surge==="boolean";
}

export function newFishingLine(foot,time,heading,random=Math.random){
  const pose={phase:"ready",at:time,fromX:foot.x,fromZ:foot.z,x:foot.x,z:foot.z,
    fishX:foot.x,fishZ:foot.z,bearing:wrap(heading),charge:0,pull:0,tension:0,reel:false,surge:false,size:0,twitch:0};
  let fish=null,radius=0,nearEdge=0,farEdge=0,angle=0,side=0,slack=0,nextRun=0,runEnd=0,runSide=1;
  let fishDistance=0,fishSide=0;
  let held=false,clock=time,outcome="";
  const end=(phase,reason,t)=>{
    outcome=reason;phaseAt(phase,t);held=false;pose.reel=false;pose.surge=false;
  };
  function phaseAt(phase,t){pose.phase=phase;pose.at=t;}
  function locate(distance,offset=0){
    return {x:foot.x+Math.sin(angle)*distance+Math.cos(angle)*offset,
      z:foot.z-Math.cos(angle)*distance+Math.sin(angle)*offset};
  }
  function wetPoint(distance,offset){
    distance=clamp(distance,nearEdge,farEdge);
    let p=locate(distance);
    const steps=Math.ceil(Math.abs(offset)/.35);
    for(let i=1;i<=steps;i++){
      const next=locate(distance,offset*i/steps);
      if(!inWater(next))break;
      p=next;
    }
    return p;
  }
  function placeLure(){
    const p=wetPoint(radius,side);
    pose.x=p.x;pose.z=p.z;
  }
  function ready(t){
    phaseAt("ready",t);held=false;pose.charge=0;pose.tension=0;pose.reel=false;pose.surge=false;
    pose.pull=0;pose.size=0;pose.twitch=0;fish=null;
  }
  function aim(degrees){
    if(pose.phase==="ready"||pose.phase==="windup")pose.bearing=wrap(pose.bearing+degrees);
  }
  function cast(t){
    pose.charge=clamp((t-pose.at)/1000,0,1);angle=pose.bearing*Math.PI/180;
    let first=null,last=0;
    for(let d=.5;d<=castReach;d+=.25){
      if(inWater(locate(d))){
        first??=d;last=d;
      }else if(first!==null){
        if(last-first>=2)break;
        first=null;
      }
    }
    if(first===null||last-first<2){
      ready(t);outcome="dry";return;
    }
    nearEdge=first+.15;farEdge=last-.15;
    const shortest=Math.min(nearEdge+4,nearEdge+(farEdge-nearEdge)*.55);
    radius=shortest+pose.charge*(Math.min(nearEdge+18,farEdge)-shortest);side=0;placeLure();
    fish=rollFish(random,pose.charge<.33?0:pose.charge<.72?1:2);
    pose.size=fish.size;
    fishDistance=Math.min(farEdge,radius+3+random()*2.7);fishSide=(random()-.5)*4;
    const search=wetPoint(fishDistance,fishSide);
    pose.fishX=search.x;pose.fishZ=search.z;
    phaseAt("cast",t);
  }
  function press(t){
    if(held)return;
    held=true;
    if(pose.phase==="ready"){outcome="";phaseAt("windup",t);}
    else if(pose.phase==="wait"){pose.reel=true;twitch(t);}
    else if(pose.phase==="bite"){
      phaseAt("fight",t);pose.reel=true;pose.tension=.24;slack=0;
      nextRun=t+900+random()*600;runEnd=0;runSide=random()<.5?-1:1;
    }else if(pose.phase==="fight")pose.reel=true;
  }
  function release(t,cancel=false){
    if(!held)return;
    held=false;pose.reel=false;
    if(pose.phase==="windup"){if(cancel)ready(t);else cast(t);}
  }
  function twitch(t,direction=0){
    if(pose.phase!=="wait"||t-pose.twitch<430)return;
    pose.twitch=t;side=clamp(side+(direction||runSide)*.40,-1.8,1.8);runSide*=-1;
    radius=Math.max(nearEdge+.1,radius-.14);placeLure();
  }
  function tick(t,steer=0){
    const dt=clamp((t-clock)/1000,0,.16);clock=t;
    const age=t-pose.at;
    if(pose.phase==="ready"||pose.phase==="windup"){
      aim(steer*dt*47);
      if(pose.phase==="windup")pose.charge=clamp(age/1000,0,1);
    }else if(pose.phase==="cast"){
      if(age>=780)phaseAt("wait",t);
    }else if(pose.phase==="wait"){
      if(steer)twitch(t,Math.sign(steer));
      if(held){radius-=dt*2.75;placeLure();}
      if(radius<=nearEdge){end("miss","retrieved",t);return;}
      const dist=Math.hypot(pose.x-pose.fishX,pose.z-pose.fishZ);
      const speed=t-pose.twitch<900?2.55:1.25;
      const fraction=Math.min(1,speed*dt/Math.max(.001,Math.hypot(radius-fishDistance,side-fishSide)));
      fishDistance+=(radius-fishDistance)*fraction;fishSide+=(side-fishSide)*fraction;
      const next=wetPoint(fishDistance,fishSide);pose.fishX=next.x;pose.fishZ=next.z;
      if(dist<.30)phaseAt("bite",t);
    }else if(pose.phase==="bite"){
      if(age>1550)end("miss","missed",t);
    }else if(pose.phase==="fight"){
      const strength=clamp((fish.size-8)/112,0,1);
      if(t>=nextRun){
        runSide=random()<.5?-1:1;runEnd=t+870+850*strength+random()*390;
        nextRun=runEnd+1300+random()*1300;
      }
      pose.surge=t<runEnd;
      pose.pull+=(steer-pose.pull)*-Math.expm1(-dt*8);
      const oppose=-runSide*pose.pull;
      const load=pose.surge?.43+.25*strength-.15*oppose:.06+.06*strength;
      pose.tension=clamp(pose.tension+dt*(held?load:pose.surge?-.27:-.43),0,1);
      slack=pose.tension<.045&&!held?slack+dt:Math.max(0,slack-dt*2);
      radius+=dt*(held?-(pose.surge?.65:2.65)*(1-.30*strength):pose.surge?1.15+.65*strength:.10);
      radius=Math.min(radius,farEdge);
      const lane=pose.surge?runSide*(1.5+strength):.65*Math.sin(age*.003);
      side+=(lane+pose.pull*.50-side)*-Math.expm1(-dt*2.4);placeLure();
      pose.fishX=pose.x;pose.fishZ=pose.z;
      if(pose.tension>=1)end("miss","snapped",t);
      else if(slack>3.1)end("miss","escaped",t);
      else if(radius<=nearEdge+.28)end("caught","caught",t);
    }else if(age>(pose.phase==="caught"?2200:900))ready(t);
  }
  return {pose,press,release,twitch,aim,tick,get outcome(){return outcome;},get fish(){return fish;}};
}
