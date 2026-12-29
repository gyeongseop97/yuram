// Local instruments. Keep the windscreen separate from scene captures and remote poses.
import {isElectric} from "./daegu-car.js";
export function instruments(host){
  let screen,dial,last=-Infinity,pass=0,wet=false;
  const drops=Array.from({length:210},()=>({x:Math.random(),y:Math.random()*.68,r:.55+Math.random()*1.6,at:0}));
  function prepare(){
    screen=document.createElement("canvas");dial=document.createElement("canvas");
    screen.style.cssText="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2";
    dial.style.cssText="position:absolute;left:50%;transform:translateX(-50%);bottom:clamp(82px,14%,130px);width:min(164px,28%);pointer-events:none;z-index:3";
    dial.width=336;dial.height=116;
    host.append(screen,dial);
  }
  function hide(){if(screen&&(!dial.hidden||!screen.hidden)){screen.hidden=dial.hidden=true;last=-Infinity;wet=false}}
  function draw(car,time,first,rain,mode){
    if(time>=last&&time-last<33)return;
    if(!screen)prepare();
    last=time;dial.hidden=first;
    const speed=Math.abs(car.speed)*3.6,ev=isElectric(car.model),sport=["sport","coupe"].includes(car.model);
    const ratio=sport?1.17:1,gear=Math.min(7,1+Math.floor(speed*ratio/39));
    const rpm=ev?speed*65:Math.min(7800,Math.max(830,speed*ratio*121/(1+(gear-1)*.62)+Math.abs(car.throttle||0)*510));
    const c=dial.getContext("2d"),accent=ev?"#51ecd8":sport?"#ffbb68":"#73d5ff";
    c.clearRect(0,0,336,116);c.fillStyle="#071e32ce";c.beginPath();c.roundRect(0,0,336,116,28);c.fill();
    c.fillStyle=accent;c.font="bold 34px system-ui";c.fillText(car.speed<-.1?"R":speed<.4?"N":ev?"D":"D"+gear,18,56);
    c.fillStyle="white";c.font="bold 54px system-ui";c.fillText(String(Math.round(speed)),86,61);
    c.font="bold 20px system-ui";c.fillText("km/h",218,34);c.fillText(Math.round(rpm/50)*50+" rpm",218,62);
    for(let i=0;i<25;i++){c.fillStyle=i<rpm/(ev?16000:8000)*25?(i>20?"#ff7359":accent):"#ffffff35";c.fillRect(19+12*i,82,9,13)}
    screen.hidden=!first||rain<.02;
    if(screen.hidden){if(wet)screen.width=1;wet=false;return}
    const w=Math.min(1100,host.clientWidth),h=Math.round(w*host.clientHeight/Math.max(1,host.clientWidth));
    if(!w||!h)return;
    if(screen.width!==w||screen.height!==h){screen.width=w;screen.height=h}
    const g=screen.getContext("2d");g.clearRect(0,0,w,h);
    const t=time*.001,cycle=t%(mode===2?1.1:2.65-rain*1.42);
    const angle=-.10-1.89*Math.sin(Math.min(1,cycle/.96)*Math.PI)**2;
    const pivot=h*.73,len=Math.min(h*.69,w*.45),moving=mode!==1&&cycle<.96;
    for(const d of drops){
      if(!wet)d.at=0;
      if(time<d.at)continue;
      // Beads run up the windscreen in the slipstream and sag at rest.
      const wind=Math.min(1,Math.abs(car.speed)/36);
      const delta=Math.min(.1,Math.max(0,t-(d.prev??t)));d.prev=t;
      d.y=(1+d.y+delta*(.018-.192*wind)*d.r*.36)%1;
      const x=d.x*w,y=d.y*h+Math.sin(t+d.x*9)*2;
      if(moving&&[.15,.54].some(p=>{const dx=x-w*p,dy=y-pivot;
        const a=Math.atan2(dy,dx);return dx*dx+dy*dy<len*len&&a>=Math.min(pass,angle)-.02&&a<=Math.max(pass,angle)+.02})){
        d.at=time+380+Math.random()*1450;continue;
      }
      g.beginPath();g.ellipse(x,y,d.r,d.r*(1.35+wind*1.9),0,0,Math.PI*2);g.fillStyle="#38698142";g.fill();g.strokeStyle="#e2faff80";g.stroke();
      g.beginPath();g.arc(x-d.r*.24,y-d.r*.63,d.r*.38,0,Math.PI*2);g.fillStyle="#f2fdffaf";g.fill();
    }
    if(moving)for(const p of [.15,.54]){
      g.save();g.translate(w*p,pivot);g.rotate(angle);g.lineCap="round";g.strokeStyle="#0b1728de";
      g.beginPath();g.moveTo(0,0);g.lineTo(len*.31,0);g.lineWidth=3;g.stroke();
      g.beginPath();g.moveTo(len*.31,0);g.lineTo(len,0);g.lineWidth=6;g.stroke();g.restore()
    }
    wet=true;pass=angle;
  }
  return {draw,hide};
}