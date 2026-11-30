// Times are seconds from dispatch. Positions and tangents are in track knots.
export const drakenTrack=[
  [-31,3,35],[-29,3.1,24],[-24,7,13],[-10,29,-13],[7,59,-46],[17,63,-55],
  [27,63,-60],[32,62.6,-61],[35.4,60.5,-61.5],[36.9,53,-61.7],[37.1,24,-61.8],
  [40,9,-60],[55,4,-53],[79,17,-35],[85,37,-16],[73,41,-3],[60,40,3],
  [54,38,8],[52.6,16,9.5],[50,6,13],[58,4,30],[76,12,46],[66,14,64],
  [41,7,69],[19,4,65],[-8,3,59],[-24,3,51],[-30,3,43]
];
const course=[[0,0,0],[8,1,.13],[17,2,.06],[51,4,.08],[60,5,.12],[67,6,.14],
  [72,7,.22],[75,7.75,.30],[79,7.75,0],[80.15,9,1.05],[81.42,10,1.55],[82.09,11,1.6],
  [82.84,12,1.4],[84.1,13,.67],[86.2,14,.38],[89,15,.26],[95,16,.14],
  [99,17,.32],[102,17,0],[103.9,18,.9],[104.75,19,1.22],[105.75,20,.92],[107.2,21,.64],
  [108.9,22,.62],[110.3,23,.8],[111.65,24,.68],[113.7,25,.42],[116,26,.39],[118.6,27,.33],[122,28,0]];
export function drakenPosition(time){
  if(time<=0)return 0;
  const i=course.findIndex(k=>k[0]>time);
  if(i<0)return 1;
  const [start,a,av]=course[i-1],[end,b,bv]=course[i],dt=end-start,u=(time-start)/dt;
  if(a===b)return a/drakenTrack.length;
  return (a+(b-a)*u*u*(3-2*u)+dt*u*(1-u)*(av*(1-u)-bv*u))/drakenTrack.length;
}
export function vikingAngle(t){
  const envelope=Math.max(0,Math.min(1,t/19,(76-t)/16));
  const phase=t*.91;
  return envelope*1.24*(Math.sin(phase)+.018*Math.sin(phase*3));
}
const clamp=x=>Math.max(0,Math.min(1,x));
function impact(t,at){const age=t-at;return age<0||age>.55?0:Math.exp(-age*9)*Math.sin(age*36);}
export function rideForces(kind,t,seat=0){
  let speed=0,jolt=0,beat=0,heave=0,bank=0;
  if(t>0&&kind==="coaster"){
    const p=drakenPosition(t),next=drakenPosition(t+.04),k=p*drakenTrack.length;
    const i=Math.min(Math.floor(k),drakenTrack.length-1),a=drakenTrack[i],b=drakenTrack[(i+1)%drakenTrack.length];
    speed=clamp((next-p)*drakenTrack.length/.04*Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/32);
    const lift=t>=8&&t<60;
    beat=lift?Math.floor((t-8)*5):Math.floor(p*124-seat*.012);
    const railPhase=lift?(t-8)*5:p*124-seat*.012;
    const fraction=railPhase-Math.floor(railPhase);
    jolt=speed*Math.exp(-fraction*8)*Math.sin(fraction*11)*.027+
      .083*impact(t,75)-.066*impact(t,79)+.053*impact(t,82.84)+.074*impact(t,99)-.063*impact(t,102)+.045*impact(t,111.65);
    heave=-.070*impact(t,79)+.065*impact(t,82.84)-.057*impact(t,102)+.046*impact(t,105.75);
  }else if(t>0&&kind==="viking"){
    speed=clamp(Math.abs(vikingAngle(t+.02)-vikingAngle(t))/.022);
    const phase=t*.91,load=speed**6;
    beat=Math.floor(phase/Math.PI);
    jolt=.019*load*Math.sin(t*27);heave=.045*load-.02*Math.abs(Math.sin(phase));
  }else if(t>0&&kind==="phaethon"){
    speed=t<5.6?.09:t<14.05?.21:t>41?clamp((47-t)/6)*.32:.54+.4*Math.abs(Math.sin((t-14.05)*.39));
    beat=Math.floor(t*(t<14.05?4:5.4));jolt=.015*speed*Math.sin(t*34)+.034*impact(t,41);
  }else if(t>0&&kind==="splash"){
    speed=t<34?.11:t<36.6?clamp((t-34)/2):clamp((40-t)/4);heave=.08*impact(t,36.6);
  }
  if(kind.startsWith("beach-")&&t>0){
    const funnel=kind==="beach-x",twist=kind==="beach-twist";
    const age=t-(twist?seat*2.45:0),start=funnel?1.5:twist?1.7:2.25;
    const hit=funnel?27.75:twist?20.2:14.4+seat*.45;
    const glide=clamp((age-start)/2.4)*clamp((hit+2.4-age)/2.4);
    if(funnel){
      const sweep=(age-10.2)*Math.PI/3.5;
      speed=glide*(age<10.2?.16+.80*clamp((age-4.4)/2.5):.28+.70*Math.abs(Math.sin(sweep)));
      bank=.047*glide*Math.sin(sweep)*clamp((age-10.2)/1.2);
    }else if(twist){
      const turn=(age-4)*1.08;
      speed=glide*(.30+.52*clamp((age-3)/3.8)+.15*Math.sin(turn));
      bank=.066*glide*Math.sin(turn);
    }else{
      const drop=seat===1?8.8:seat===2?6.9:6.2;
      speed=glide*(.22+.75*Math.exp(-((age-drop-1.55)**2)/6)+.36*clamp((age-drop)/2));
      bank=seat===2?.052*glide*Math.sin((age-5)*1.18):0;
    }
    speed=clamp(speed);
    heave=.074*impact(age,hit);jolt=speed*.009*Math.sin(age*24)+.043*impact(age,hit+.1);
  }
  return {speed,jolt,beat,heave,bank};
}
