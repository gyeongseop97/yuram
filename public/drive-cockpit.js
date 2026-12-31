import {gearFor,engineRpm,localGear,indicatorPhase} from "./daegu-car.js";
import {drawIndicators} from "./drive-instruments.js";
import {mountainZone,mountainRoad,gatRoad,gatTrail} from "./palgong.js";
import * as T from "three";
import {drivingGuide} from "./daegu-drive-guide.js";
import {localDaegu} from "./region-coordinates.js";
import {roads} from "./daegu-layout.js";

import {cockpitLayout} from "./vehicle-cabins.js";

const accents={g80:"#ffc586",bmw:"#ff7139",evy:"#77e1f7",box:"#ba97ff",sport:"#f8c828",gt:"#69eaf6",retro:"#ff934a",peak:"#ffda60",cross:"#f5bd74",mini:"#ff9e47",coupe:"#ed6740",wagon:"#46caff",suv:"#ffc93b",sedan:"#86d2ff",
  trek:"#ffb44c",shuttle:"#77f9e7",rally:"#d2ff4a",apex:"#ff5538"};
function label(c,value,x,y,size,color="white",width=182){
  c.fillStyle=color;c.font="bold "+size+"px sans-serif";c.textAlign="center";c.fillText(value,x,y,width);
}
function rect(c,x,y,w,h,r,color){
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
function cluster(c,id,f,rpm,gear,speed,brake,redline,heading){
  const accent=accents[id],modern=id==="bmw"||id==="wagon",race=id==="sport";
  const classic=id==="retro"||id==="coupe",ev=id==="gt";
  const bg=c.createLinearGradient(0,0,0,256);
  bg.addColorStop(0,"#050711");bg.addColorStop(.56,id==="g80"?"#393138":id==="box"?"#153671":classic?"#181818":"#102233");bg.addColorStop(1,"#030609");
  c.clearRect(0,0,640,256);rect(c,0,0,640,256,14,bg);
  const unit=brake?"BRAKE":"km/h";
  const revs=Math.round(rpm*redline/50)*50;
  if(id==="trek"){
    // Separate amber-lit instruments flank the speed, gear and compass.
    for(const sign of [-1,1]){
      const x=320+sign*192;
      rect(c,x-90,24,180,207,16,"#87735b");rect(c,x-85,29,170,197,13,"#131619");
      if(sign<0){
        label(c,"RPM",x,66,22,accent);
        for(let i=0;i<15;i++)rect(c,x-66+i*9,103-i*1.3,6,37+i*1.3,2,
          i>=rpm*15?"#383732":i>12?"#ed5525":accent);
        label(c,revs,x,196,41);
      }else{
        const direction=((heading%360)+360)%360;
        label(c,Math.round(direction)%360+"°",x,202,30,accent);
        c.save();c.translate(x,102);c.rotate(-direction*Math.PI/180);
        for(let i=0;i<24;i++){c.fillStyle=i%6?"#8d8a81":accent;c.fillRect(-2,-59,4,i%6?7:13);c.rotate(Math.PI/12);}
        c.beginPath();c.moveTo(0,-42);c.lineTo(17,13);c.lineTo(0,5);c.lineTo(-17,13);c.closePath();
        c.fillStyle=accent;c.fill();c.restore();
      }
    }
    label(c,gear,320,48,34,accent);label(c,speed,320,131,84);
    label(c,unit,320,172,29,brake?"#ff7763":accent);
    return;
  }
  if(id==="shuttle"){
    const glow=brake?"#ff9c64":accent;
    rect(c,4,4,632,248,23,"#0c252b");
    label(c,gear,320,62,36,glow);label(c,speed,320,169,116);label(c,unit,320,211,30,glow);
    label(c,"EV",98,101,36,accent);label(c,"MOTOR",539,91,21,accent);
    label(c,revs,539,141,39);label(c,"rpm",539,173,20,accent);
    rect(c,35,132,132,10,5,"#294d50");
    if(f>0)rect(c,35,132,Math.max(8,132*f),10,5,glow);
    for(let i=0;i<25;i++)rect(c,45+22.5*i,227,19,7,3,i<rpm*25?accent:"#285057");
    return;
  }
  if(id==="rally"){
    // Large sweep tach and shift warning. Use the actual redline per car.
    c.save();c.translate(131,133);
    for(let i=0;i<=28;i++){
      c.save();c.rotate(-2.23+i*4.46/28);
      c.fillStyle=i>23?"#ff5b36":i<=rpm*28?accent:"#48617b";
      c.fillRect(-4,-107,8,i%4?17:25);c.restore();
    }
    c.rotate(rpm*4.46-2.23);c.fillStyle="#fff";c.fillRect(-3,-81,6,30);c.restore();
    label(c,revs,131,145,36);label(c,"RPM",131,173,21,accent);
    label(c,gear,320,49,37,accent);label(c,speed,387,144,105);
    label(c,unit,387,183,30,brake?"#ff7550":accent);
    for(let j=0;j<5;j++)rect(c,522,64+26*j,64,19,3,rpm>.69+(4-j)*.055?(j<2?"#ff512b":accent):"#324463");
    return;
  }
  if(id==="apex"){
    rect(c,4,4,632,248,10,"#131419");
    // A progressively filled shift strip and driver-facing gear cell.
    for(let i=0;i<24;i++)rect(c,24+i*24.9,69,21,14,2,
      i<rpm*24?(i>20?accent:i>15?"#ffc444":"#a4ffbe"):"#383f45");
    rect(c,39,99,124,127,14,rpm>.95?accent:"#3a2023");
    label(c,gear,101,185,65);label(c,speed,314,163,92);
    label(c,unit,314,201,31,brake?"#ff7765":accent);
    label(c,revs,526,165,43);label(c,"RPM",526,203,24,accent);
    label(c,rpm>.95?"SHIFT":"APEX",320,48,26,accent);return;
  }
  function dial(x,r,value,yellow=false){
    c.save();c.translate(x,129);if(classic)c.scale(.8,1);
    const start=2.25,end=start+Math.min(1,value)*4.91;
    if(id==="suv"){
      rect(c,-r,-r,r*2,r*2,12,"#777d80");rect(c,4-r,4-r,r*2-8,r*2-8,10,"#0b0c0f");
    }
    const arc=(r,color,width,from=0,to=Math.PI*2)=>{
      c.beginPath();c.arc(0,0,r,from,to);c.strokeStyle=color;c.lineWidth=width;c.stroke();
    };
    arc(r,classic?"#b7bbc0":"#596b76",5);
    c.fillStyle=yellow?"#ffce20":id==="box"?"#082651":id==="g80"?"#182e36":"#080e13";c.fill();
    arc(r-6,accent,5,start,end);
    const ink=yellow?"#171612":"#f6f8f9";
    for(let i=0;i<=32;i++){
      const t=start+i*4.91/32,dx=Math.cos(t),dy=Math.sin(t);
      const line=(a,b,w,col)=>{
        c.lineWidth=w;c.strokeStyle=col;c.beginPath();c.moveTo(dx*a,dy*a);c.lineTo(dx*b,dy*b);c.stroke();
      };
      line(r*.89,r*(i%4?.83:.74),i%4?2:4,i>=30?"#f34623":ink);
      if(i%4===0&&r>96)label(c,i/4,dx*r*.62,dy*r*.62+6,17,ink);
    }
    c.rotate(end);c.fillStyle=yellow||classic?"#ff4119":accent;c.fillRect(r*.33,-3,r*.51,6);c.restore();
  }
  if(modern){
    for(const sign of [-1,1]){
      c.save();c.translate(320,0);c.scale(sign,1);
      const corners=id==="bmw"?[[65,29],[174,29],[265,101],[265,148],[186,223],[85,223]]:[[75,215],[140,201],[254,68],[223,34],[117,34]];
      c.beginPath();for(const p of corners)c.lineTo(...p);
      c.strokeStyle="#536675";c.lineWidth=14;c.stroke();
      c.setLineDash([550*(sign<0?f:rpm),1000]);c.lineWidth=10;c.strokeStyle=accent;c.stroke();c.setLineDash([]);
      for(let j=0;j<7;j++)c.fillStyle="#f3fbff",c.fillRect(210-j*15,56+j*18,7,3);
      c.restore();
    }
    label(c,"km/h",149,142,24);label(c,"×1000",493,142,21);
  }else if(classic||race||ev||id==="peak"||id==="mini"){
    if(classic)for(const x of [60,580])dial(x,67,x===60?.49:.72);
    const gap=classic?153:id==="mini"?186:203;
    dial(320-gap,classic?86:id==="mini"?71:92,f);
    dial(320+gap,classic?86:id==="mini"?71:92,ev?rpm:.63);
    dial(320,id==="mini"?121:115,rpm,race);
  }else{
    for(const x of [127,513])dial(x,id==="g80"?102:id==="suv"?107:114,x===127?f:rpm);
  }
  if(race||classic||ev||id==="peak"||id==="mini"){
    rect(c,272,26,96,32,10,race?"#ffce20":"#0b1018");
    rect(c,260,75,120,70,14,race?"#ffce20":"#0b1018");
  }
  const badge=race?"#151714":"white";
  label(c,gear,320,55,31,race?badge:accent);
  label(c,speed,320,133,modern?84:70,badge);
  label(c,brake?"BRAKE":"km/h",320,165,23,brake?"#ff6758":badge);
}

// One shared pair of displays per local camera. Only upload pixels while seated.
export function cockpitDisplays(){
  let panel,gauge,map,previous=-Infinity,near=[],cx=Infinity,cz=Infinity,lastSignals=0;
  function screen(w,h){
    const c=document.createElement("canvas");c.width=w;c.height=h;
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=true;
    tex.minFilter=T.LinearMipmapLinearFilter;tex.anisotropy=4;
    const m=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:tex,toneMapped:false,alphaTest:.4}));
    m.rotation.order="YXZ";m.rotation.y=Math.PI;m.rotation.x=-.205;m.name="cockpit";
    panel.add(m);return {m,c:c.getContext("2d"),tex};
  }
  function show(car,p,time,night){
    if(!panel){
      panel=new T.Group();gauge=screen(640,256);map=screen(512,304);
    }
    const v=car.spec,model=p.daeguRide.model;
    if(panel.parent!==car.group){
      car.group.add(panel);previous=-Infinity;
      const [meter,nav]=cockpitLayout(model,v);
      gauge.m.visible=!!meter;
      for(const [display,pos] of [[gauge,meter],[map,nav]]){
        if(!pos)continue;
        const [x,y,z,w,h]=pos;
        display.m.position.set(x,v.seatY+y,v.frontZ+z);
        display.m.scale.set(w,h,1);
      }
    }
    panel.visible=true;
    const signals=indicatorPhase(time)?p.daeguRide.controls&3:0;
    if(signals===lastSignals&&time-previous<84&&time>=previous)return;
    lastSignals=signals;
    previous=time;
    const ev=v.cylinders===0;
    const speed=Math.round(Math.hypot(p.vx||0,p.vy||0)*3.6),a=p.heading*Math.PI/180;
    const reverse=p.vx*Math.sin(a)-p.vy*Math.cos(a)<-.1;
    const accent=accents[model];
    const gear=localGear.get(p.daeguRide)??gearFor(v,speed,car.displayGear);
    car.displayGear=gear;
    const rpm=engineRpm(v,speed,gear)/v.redline;
    const status=reverse?"R":!speed?"N":ev&&v.gears.length===1?"D":"D"+gear;
    if(gauge.m.visible){
      cluster(gauge.c,model,speed/v.kph,rpm,status,speed,p.daeguRide.braking,v.redline,p.heading);
      drawIndicators(gauge.c,signals,320,44,100,25);
      gauge.tex.needsUpdate=true;
    }
    const d=map.c,nav=drivingGuide?.drive,loc=localDaegu(p);
    if(Math.hypot(loc.x-cx,loc.z-cz)>155){
      cx=loc.x;cz=loc.z;near=[];
      for(const r of cz< -3540?[mountainRoad,gatRoad,gatTrail]:cz< -2440?[...roads,mountainRoad]:roads){
        const ps=r.points;
        for(let i=1;i<ps.length;i++){
          const b=ps[i],a=ps[i-1];
          if(Math.min(a.x,b.x)>cx+520||Math.max(a.x,b.x)<cx-520||Math.min(a.z,b.z)>cz+520||Math.max(a.z,b.z)<cz-520)continue;
          near.push([a,b]);
        }
      }
    }
    const tablet=model==="evy",circle=model==="cross",light=night<.45&&["g80","evy","sedan","mini","cross","wagon","shuttle"].includes(model);
    d.clearRect(0,0,512,304);d.save();
    if(circle){
      d.beginPath();d.ellipse(256,152,255,151,0,0,Math.PI*2);d.clip();
      d.fillStyle="#152635";d.fillRect(0,0,512,304);
      label(d,speed,236,75,64,"white");label(d,status,351,67,29,accent);
      label(d,"km/h",235,94,18,accent);
      d.translate(0,100);d.scale(1,.62);
    }else if(tablet){
      d.fillStyle=light?"#f5f6fa":"#122330";d.fillRect(0,0,512,304);
      const text=light?"#1d242a":"white";
      label(d,speed,78,77,68,text);label(d,"km/h",77,102,18,text);
      label(d,status,78,135,23,text);
      for(const s of [-1,1]){
        d.beginPath();d.moveTo(78+s*22,146);d.lineTo(78+s*63,277);
        d.lineWidth=4;d.strokeStyle="#9eb0c2";d.stroke();
      }
      rect(d,57,180,42,78,13,"#647f96");rect(d,61,198,34,32,9,"#17273a");
      rect(d,60,244,36,5,2,p.daeguRide.braking?"red":"#e8716c");
      d.translate(155,0);d.scale(357/512,1);
    }
    const tint=model==="trek"?"#2a2721":model==="shuttle"?"#133238":model==="rally"?"#142545":model==="apex"?"#201d27":model==="retro"?"#312822":"#12293a";
    d.fillStyle=light?(mountainZone(loc.x,loc.z)?"#c5dfc3":"#d4ddd9"):tint;d.fillRect(0,0,512,304);
    d.beginPath();d.rect(0,0,512,304);d.clip();
    d.save();d.translate(256,221);d.rotate(-a);
    d.strokeStyle=light?"#6e8d8d":"#536c7d";d.lineWidth=19;d.lineCap="round";d.beginPath();
    for(const [a,b] of near){d.moveTo(a.x-loc.x,a.z-loc.z);d.lineTo(b.x-loc.x,b.z-loc.z);}
    d.stroke();d.strokeStyle=light?"#fffef7":"#8196a1";d.lineWidth=11;d.stroke();
    if(nav?.cue){
      d.beginPath();d.moveTo(0,0);
      for(let i=nav.cue.index+1;i<Math.min(nav.path.length,nav.cue.index+100);i++)d.lineTo(nav.path[i].x-p.x,nav.path[i].y-p.y);
      d.strokeStyle=light?"#0281ff":["trek","shuttle","rally","apex"].includes(model)?accent:"#30f7c3";d.lineJoin="round";d.lineWidth=14;d.stroke();
    }
    d.restore();d.beginPath();d.moveTo(256,184);d.lineTo(282,244);d.lineTo(256,233);d.lineTo(230,244);d.closePath();
    d.fillStyle="#20a3ff";d.fill();d.strokeStyle="white";d.lineWidth=5;d.stroke();
    d.textAlign="left";
    d.fillStyle=light?"#25415c":"#081722";d.fillRect(0,0,512,70);d.fillStyle="#edfcff";d.font="bold 39px sans-serif";
    d.fillStyle=accent;d.fillRect(0,65,512,5);
    d.fillStyle="white";
    d.fillText(nav?.instruction||(mountainZone(loc.x,loc.z)?"팔공산로":"대구")+"   ·   "+["북","북동","동","남동","남","남서","서","북서"][(Math.round(p.heading/45)+8)%8],circle?86:22,50,circle?338:468);
    d.restore();
    if(circle)drawIndicators(d,signals,256,69,139,26);
    if(tablet)drawIndicators(d,signals,78,150,43,23);
    map.tex.needsUpdate=true;
  }
  return {show,hide(){if(panel){panel.visible=false;}}};
}
