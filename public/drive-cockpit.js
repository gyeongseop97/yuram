import {gearFor,engineRpm,localGear} from "./daegu-car.js";
import {mountainZone,mountainRoad} from "./palgong.js";
import * as T from "three";
import {drivingGuide} from "./daegu-drive-guide.js";
import {localDaegu} from "./region-coordinates.js";
import {roads} from "./daegu-layout.js";

// One shared pair of displays per local camera. Only upload pixels while seated.
export function cockpitDisplays(){
  let panel,gauge,map,previous=-Infinity,near=[],cx=Infinity,cz=Infinity;
  function screen(w,h){
    const c=document.createElement("canvas");c.width=w;c.height=h;
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.generateMipmaps=false;
    tex.minFilter=T.LinearFilter;
    const m=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:tex,toneMapped:false}));
    m.rotation.order="YXZ";m.rotation.y=Math.PI;m.rotation.x=-.205;m.name="cockpit";
    panel.add(m);return {m,c:c.getContext("2d"),tex};
  }
  function show(car,p,time,night){
    if(!panel){
      panel=new T.Group();gauge=screen(640,256);map=screen(512,304);
    }
    const v=car.spec;
    if(panel.parent!==car.group){
      car.group.add(panel);previous=-Infinity;
      gauge.m.position.set(v.seatX,v.seatY+.595,v.frontZ+.585);gauge.m.scale.set(.386,.155,1);
      map.m.position.set(-.033,v.seatY+.484,v.frontZ+.573);map.m.scale.set(.304,.182,1);
    }
    panel.visible=true;
    if(time-previous<84&&time>=previous)return;
    previous=time;
    const model=p.daeguRide.model,ev=model==="gt"||model==="evy",sport=v.kph>=215;
    const speed=Math.round(Math.hypot(p.vx||0,p.vy||0)*3.6),a=p.heading*Math.PI/180;
    const reverse=p.vx*Math.sin(a)-p.vy*Math.cos(a)<-.1;
    const accent=ev?"#4df3f5":sport?"#ff7541":"#8dc7ff";
    const gear=localGear.get(p.daeguRide)??gearFor(v,speed,car.displayGear);
    car.displayGear=gear;
    const rpm=engineRpm(v,speed,gear)/v.redline;
    const c=gauge.c;c.textAlign="center";
    const gradient=c.createLinearGradient(0,0,0,256);
    gradient.addColorStop(0,"#050e19");gradient.addColorStop(.66,"#183749");gradient.addColorStop(1,"#02070c");
    c.fillStyle=gradient;c.fillRect(0,0,640,256);
    for(const [x,f] of [[126,speed/v.kph],[514,rpm]]){
      const start=2.25,end=4.91*f+start;
      for(const [color,e] of [["#435469",7.16],[accent,end]]){
        c.strokeStyle=color;c.lineWidth=10;c.beginPath();c.arc(x,128,99,start,e);c.stroke();
      }
      c.lineWidth=3;c.strokeStyle="#e5f9ff";
      for(let i=0;i<=30;i++){
        const t=start+i*4.91/30;
        c.beginPath();c.moveTo(x+88*Math.cos(t),128+88*Math.sin(t));
        const r=i%5?83:73;c.lineTo(x+r*Math.cos(t),128+r*Math.sin(t));c.stroke();
      }
      c.lineWidth=6;c.strokeStyle=accent;c.beginPath();c.moveTo(x,128);c.lineTo(x+79*Math.cos(end),128+79*Math.sin(end));c.stroke();
      c.fillStyle="white";c.font="bold 24px sans-serif";c.fillText(x===126?"km/h":ev?"EV":"RPM",x,209);
    }
    c.fillStyle="white";c.font="bold 82px sans-serif";c.fillText(speed,320,132);
    c.font="bold 35px sans-serif";c.fillStyle=accent;c.fillText(reverse?"R":!speed?"N":ev&&v.gears.length===1?"D":"D"+gear,320,55);
    c.fillStyle=p.daeguRide.braking?"#ff7766":"#bbdcf9";c.font="bold 22px sans-serif";
    c.fillText(p.daeguRide.braking?"BRAKE":v.name,320,222,214);
    gauge.tex.needsUpdate=true;
    const d=map.c,nav=drivingGuide?.drive,loc=localDaegu(p);
    if(Math.hypot(loc.x-cx,loc.z-cz)>155){
      cx=loc.x;cz=loc.z;near=[];
      for(const r of cz< -3540?[mountainRoad]:cz< -2440?[...roads,mountainRoad]:roads){
        const ps=r.points;
        for(let i=1;i<ps.length;i++){
          const b=ps[i],a=ps[i-1];
          if(Math.min(a.x,b.x)>cx+520||Math.max(a.x,b.x)<cx-520||Math.min(a.z,b.z)>cz+520||Math.max(a.z,b.z)<cz-520)continue;
          near.push([a,b]);
        }
      }
    }
    d.fillStyle=night>.45?"#102131":"#1a3846";d.fillRect(0,0,512,304);
    d.save();d.translate(256,221);d.rotate(-a);
    d.strokeStyle="#527586";d.lineWidth=6;d.beginPath();
    for(const [a,b] of near){d.moveTo(a.x-loc.x,a.z-loc.z);d.lineTo(b.x-loc.x,b.z-loc.z);}
    d.stroke();
    if(nav?.cue){
      d.beginPath();d.moveTo(0,0);
      for(let i=nav.cue.index+1;i<Math.min(nav.path.length,nav.cue.index+100);i++)d.lineTo(nav.path[i].x-p.x,nav.path[i].y-p.y);
      d.strokeStyle="#30f7c3";d.lineJoin="round";d.lineWidth=14;d.stroke();
    }
    d.restore();d.beginPath();d.moveTo(256,184);d.lineTo(282,244);d.lineTo(256,233);d.lineTo(230,244);d.closePath();
    d.fillStyle="#20a3ff";d.fill();d.strokeStyle="white";d.lineWidth=5;d.stroke();
    d.fillStyle="#081722";d.fillRect(0,0,512,70);d.fillStyle="#edfcff";d.font="bold 39px sans-serif";
    d.fillText(nav?.instruction||(mountainZone(loc.x,loc.z)?"팔공산로":"대구")+"   ·   "+["북","북동","동","남동","남","남서","서","북서"][(Math.round(p.heading/45)+8)%8],22,50,468);
    map.tex.needsUpdate=true;
  }
  return {show,hide(){if(panel){panel.visible=false;}}};
}