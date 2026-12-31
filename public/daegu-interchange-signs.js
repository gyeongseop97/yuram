import * as T from "three";
import {roads,daeguWalkable} from "./daegu-layout.js";
import {lanePlan,rampColor,forkSection} from "./daegu-lanes.js";
import {createDaeguRoadClearance} from "./daegu-road-clearance.js";
import {nearStationFurniture} from "./daegu-dalgu-stops.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {roadHeight} from "./daegu-overpass.js";

// One-way approaches, fork X, advance distance, straight and exit legends,
// exit way. The last two advance distances include the intervening deck.
const sites=[
  [14664,-6250.6,120,"성서산단","Seongseo Ind. Complex","성서IC","Seongseo IC",13649],
  [14144,-6738,150,"죽전네거리","Jukjeon Jct.","남대구IC","S. Daegu IC",13656],
  [14144,-6597.2,100,"죽전네거리","Jukjeon Jct.","서대구IC","W. Daegu IC",13657],
  [14289,-6613,150,"남대구IC","S. Daegu IC","성서산단","Seongseo Ind. Complex",13529],
  [13680,-6293.9,50,"서대구IC","W. Daegu IC","성서IC","Seongseo IC",14699],
  [14543,-11301.9,150,"달서IC","Dalseo IC","다사IC","Dasa IC",14565],
  [13825,-11393.5,150,"성서","Seongseo","달서IC","Dalseo IC",14653],
  [14608,-11016.6,66,"성주","Seongju","칠곡JC","Chilgok JC",14564,334],
  [14656,-11445.6,105,"칠곡JC","Chilgok JC","다사IC","Dasa IC",14652,95]
];

function approach(road,fork,d){
  for(let i=road.points.findIndex(p=>p.x===fork);i>0;i--){
    const a=road.points[i-1],b=road.points[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(d<=len)return {x:b.x-d*dx/len,z:b.z-d*dz/len,dx:dx/len,dz:dz/len};
    d-=len;
  }
}
export function interchangeSites(){
  const clear=createDaeguRoadClearance(roads),result=[];
  for(const [source,fork,advance,thru,en,exit,roman,link,extra=0] of sites){
    const id=forkSection(source,fork);
    const road=roads[id],half=lanePlan(road).width/2;
    search:for(const delta of [0,-5,5,-10,10,-15,15]){
      const p=approach(road,fork,advance+delta);
      if(!p)continue;
      for(let u=half+1.35;u<=half+4.4;u+=.5){
        const x=p.x-p.dz*u,z=p.z+p.dx*u;
        if(!clear.isClear(x,z,.86,{accept:()=>true})||!daeguWalkable({x,z})||nearStationFurniture(x,z))continue;
        const y=roadHeight(p.x,p.z,null,road),base=surfaceAt(x,z);
        if(base>y+1.4)continue;
        result.push({id,x,z,y,base,u,thru,en,exit,roman,link,yaw:Math.atan2(-p.dx,-p.dz),
          distance:10*Math.round((advance+delta+extra)/10)});
        break search;
      }
    }
  }
  return result;
}
// One bilingual face per sign. Its normal points back at approaching
// traffic, so the exit panel and mast are always on the driver's right.
function legend(q){
  const canvas=document.createElement("canvas");
  canvas.width=1024;canvas.height=288;
  const g=canvas.getContext("2d"),ink="#f8fcf6";
  g.fillStyle="#08724f";g.fillRect(0,0,1024,288);
  g.strokeStyle=ink;g.lineWidth=6;g.strokeRect(9,9,1006,270);
  g.fillStyle=ink;g.fillRect(509,10,5,268);
  const label=(x,y,text,size,w)=>{
    g.font='bold '+size+'px "Noto Sans KR","Malgun Gothic",sans-serif';
    g.textAlign="center";g.textBaseline="middle";
    g.fillStyle=ink;g.fillText(text,x,y,w);
  };
  function arrow(x,y,angle){
    g.save();g.translate(x,y);g.rotate(angle);g.beginPath();
    g.moveTo(0,-57);g.lineTo(-41,-6);g.lineTo(-11,-16);g.lineTo(-11,58);
    g.lineTo(11,58);g.lineTo(11,-16);g.lineTo(41,-6);g.closePath();
    g.fillStyle=ink;g.fill();g.restore();
  }
  if(q.street){
    arrow(78,79,-Math.PI/2);arrow(938,79,Math.PI/2);
    label(308,75,q.thru,61,370);label(711,75,q.exit,61,336);
    g.fillStyle="#1c58ac";g.fillRect(12,141,1000,135);
    label(512,189,q.street,66,590);
    label(512,247,q.en,31,590);
    label(102,207,"〈",74,100);label(922,207,"〉",74,100);
  }else{
    arrow(78,144,q.split?-Math.PI/4:0);arrow(938,139,Math.PI/4);
    label(306,110,q.thru,69,353);
    label(306,183,q.en,31,366);
    label(704,q.split?110:89,q.exit,66,336);
    label(704,q.split?183:151,q.roman,31,343);
    if(!q.split){
      g.fillStyle=rampColor(roads[q.link]);g.fillRect(551,214,133,14);
      label(792,219,q.distance+" m",40,175);
    }
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshStandardMaterial({map,roughness:.47,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.25});
}

function sign(parent,q){
  const group=new T.Group();
  group.name=q.street??(q.split?q.exit:q.exit+" "+q.distance+" m");
  group.position.set(q.x,q.y,q.z);group.rotation.y=q.yaw;
  const w=q.split?5.36:q.street?5.98:Math.min(9.72,q.u*1.59),h=w*288/1024;
  const mid=q.split?0:-Math.max(q.u,w*.5+.51),y=(q.split?3.76:5.86)+h*.5;
  const hardware=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),36);
  const matrix=new T.Object3D(),tint=new T.Color();
  hardware.count=0;
  function box(x,y,z,w,h,d,c,a=0){
    matrix.position.set(x,y,z);matrix.rotation.z=a;
    matrix.scale.set(w,h,d);matrix.updateMatrix();
    hardware.setMatrixAt(hardware.count,matrix.matrix);
    hardware.setColorAt(hardware.count++,tint.setHex(c));
  }
  const steel=0x607078,silver=0xb9c4c6;
  const deck=q.y-q.base>1.4,bottom=deck?-.52:q.base-q.y-.37;
  // A deck-mounted sign has a short bracket on the outer girder.
  if(deck)box(-.83,-.42,0,2.3,.37,1.16,steel);
  box(0,(bottom+y+1)/2,0,.33,y+1-bottom,.33,silver);
  box(0,bottom+.63,0,.48,1.26,.48,steel);
  box(0,bottom+1.27,0,.53,.1,.53,silver);
  const length=q.split?w-.16:-mid+w*.5-.26;
  for(const side of [-1,1])box(q.split?0:-length/2,y+side*.46,0,length,.14,.13,silver);
  const n=Math.ceil(length/1.32),step=length/n;
  for(let i=0;i<n;i++)box((q.split?length/2:0)-(i+.5)*step,y,0,Math.hypot(step,.92),.088,.093,
    steel,Math.atan2(i%2?.92:-.92,step));
  box(mid,y,.178,w+.045,h+.046,.172,steel);
  for(const dx of [-.36,-.12,.12,.36]){
    box(mid+w*dx,y,.081,.12,h-.14,.097,silver);
    box(mid+w*dx,y+h*.5+.044,.43,.12,.1,.79,steel);
    box(mid+w*dx,y+h*.5+.023,.81,.58,.104,.21,silver);
  }
  hardware.receiveShadow=true;
  const board=new T.Mesh(new T.PlaneGeometry(w,h),legend(q));
  board.receiveShadow=true;board.position.set(mid,y,.274);
  group.add(hardware,board);parent.add(group);
  return {group,face:board.material};
}
export function createInterchangeSigns(parent,kit){
  const list=interchangeSites();
  for(const q of [
    {x:-11336.98,z:1707.1,yaw:-.126,u:3.82,thru:"성주  대실역",exit:"성서",street:"달구벌대로",en:"Dalgubeol-daero"},
    {x:-11403.2,z:1862.8,yaw:Math.PI-.183,u:0,split:true,thru:"다사IC",en:"Dasa IC",exit:"강정고령보",roman:"Gangjeonggoryeongbo"}
  ]){
    const base=surfaceAt(q.x,q.z);
    list.push({...q,y:base,base});
  }
  return (camera,quality,night=0)=>{
    const {x,z}=camera.position,r=quality==="low"?245:380;
    for(const q of list){
      const visible=(q.x-x)**2+(q.z-z)**2<r*r;
      if(visible&&!q.model){
        q.model=sign(parent,q);
        kit.refreshShadows?.();
      }
      if(!q.model)continue;
      q.model.group.visible=visible;
      if(visible)q.model.face.emissiveIntensity=.16+.36*night;
    }
  };
}
