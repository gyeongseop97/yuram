import {isElectric,carSpec,gearFor,engineRpm,indicatorPhase} from "./daegu-car.js";

export function drawIndicators(c,bits,x,y,gap,size){
  if(!bits)return;
  for(let i=1;i<=2;i++){
    if(!(bits&i))continue;
    const side=i===1?-1:1;
    c.save();c.translate(x+side*gap,y);c.scale(side*size,size);
    c.fillStyle="#071e27";c.beginPath();c.roundRect(-1.27,-1.05,2.54,2.1,.57);c.fill();
    c.fillStyle="#55ff9c";c.beginPath();c.moveTo(1,0);c.lineTo(.03,-.82);
    c.lineTo(.03,-.36);c.lineTo(-.96,-.36);c.lineTo(-.96,.36);
    c.lineTo(.03,.36);c.lineTo(.03,.82);c.closePath();c.fill();c.restore();
  }
}

export function instruments(host){
  let dial,last=-Infinity,lastDial="";
  function prepare(){
    dial=document.createElement("canvas");
    dial.style.cssText="position:absolute;left:50%;transform:translateX(-50%);bottom:clamp(82px,14%,130px);width:min(164px,28%);pointer-events:none;z-index:3";
    dial.width=336;dial.height=116;
    host.append(dial);
  }
  function hide(){if(dial)dial.hidden=true;}
  function drawDial(car,signals){
    const speed=Math.abs(car.speed)*3.6,ev=isElectric(car.model),sport=["sport","coupe"].includes(car.model);
    const spec=carSpec(car.model),gear=car.gear??gearFor(spec,speed);
    const rpm=engineRpm(spec,speed,gear);
    const key=[car.model,Math.round(speed),car.speed<-.1,speed<.4,gear,Math.round(rpm/50),Math.ceil(rpm/spec.redline*25),signals].join("/");
    if(lastDial===key)return;
    lastDial=key;
    const c=dial.getContext("2d"),accent=ev?"#51ecd8":sport?"#ffbb68":"#73d5ff";
    c.clearRect(0,0,336,116);c.fillStyle="#071e32ce";c.beginPath();c.roundRect(0,0,336,116,28);c.fill();
    c.fillStyle=accent;c.font="bold 34px system-ui";c.fillText(car.speed<-.1?"R":speed<.4?"N":ev&&spec.gears.length===1?"D":"D"+gear,18,56);
    c.fillStyle="white";c.font="bold 54px system-ui";c.fillText(String(Math.round(speed)),86,61);
    c.font="bold 20px system-ui";c.fillText("km/h",218,34);c.fillText(Math.round(rpm/50)*50+" rpm",218,62);
    for(let i=0;i<25;i++){c.fillStyle=i<rpm/spec.redline*25?(i>20?"#ff7359":accent):"#ffffff35";c.fillRect(19+12*i,82,9,13)}
    drawIndicators(c,signals,168,88,139,16);
  }
  function draw(car,time,first,controls=0){
    if(first){hide();return;}
    if(time>=last&&time-last<33&&dial&&!dial.hidden)return;
    if(!dial)prepare();
    last=time;dial.hidden=false;
    drawDial(car,indicatorPhase(time)?controls&3:0);
  }
  return {draw,hide};
}
