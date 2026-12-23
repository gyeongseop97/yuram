import {dalguStops,nearStationFurniture,eachStationFixture} from "./daegu-dalgu-stops.js";
import {SIZE} from "./daegu-art-grid.js";
import {roads} from "./daegu-layout.js";
import {lanePlan} from "./daegu-lanes.js";
import {createDaeguRoadClearance} from "./daegu-road-clearance.js";
const green=0x047b58,steel=0x526271,silver=0xb5bdbf,glass=0x638790,ivory=0xf5f0df;
function shelter(k,p){
  const f=k.frame(p.x,p.z,p.yaw);
  f.mass(0,.01,0,6.6,.18,2.62,0xb4b2a7);
  f.mass(0,2.74,0,6.15,.19,2.24,steel);
  f.mass(0,2.63,-1.1,6.15,.23,.07,0x167b9b);
  f.lamp(0,2.59,-.68,5.5,.047,.105,0xd6fafa);
  f.box(.42,.47,.43,3.82,.18,.52,0x976d49);
  for(const x of [-2.82,-1.47,.57,2.8]){
    f.mass(x,1.35,.84,.105,2.71,.12,steel);
    f.box(x,.28,.46,.075,.56,.12,steel);
  }
  for(const x of [-.45,1.69]){
    f.panel(x,1.44,.847,1.97,1.94,0xa1ced1,1,1,Math.PI);
    for(const h of [.76,1.09])f.box(x,h,.81,2.05,.05,.04,ivory);
  }
  f.box(-2.15,1.43,.84,1.3,2.1,.13,0x143748);
  f.sign(-2.15,1.47,.76,1.14,1.8,"버스","DAEGU",9,Math.PI);
  f.sign(.54,2.51,-1.145,4.55,.51,p.name,"대구광역시 시내버스",9,Math.PI);
  f.mass(3.32,1.57,-.42,.13,3.23,.13,steel);
  f.mass(3.32,2.98,-.42,.15,.93,.84,0x175da8);
  for(const s of [-1,1])f.sign(3.32+s*.083,2.98,-.42,.81,.76,"BUS","",9,s*Math.PI/2);
}
function subway(k,p){
  const f=k.frame(p.x,p.z,p.yaw);
  const line=p.line===12?"1·2":String(p.line??2);
  const tint=p.line===1?0xbf3e41:p.line===12?0x234176:green,theme=p.line===1?2:p.line===12?9:3;
  // Narrow pavements get a double-sided entrance totem instead of a
  // canopy projecting through the adjacent building or road.
  if(p.compact){
    f.mass(0,1.39,.4,.32,3.1,.28,steel);
    f.mass(0,2.87,.4,2.28,1.02,.31,tint);
    for(const s of [-1,1])f.sign(0,2.87,.4+s*.157,2.24,.98,p.name,line+"호선 · "+p.exit+"번 출구",theme,s>0?0:Math.PI);
    return;
  }
  for(const s of [-1,1]){
    f.mass(0,.28,s*1.41,8.02,.68,.26,0xa5a6a0);
    f.mass(0,1.005,s*1.41,7.9,.067,.07,silver);
    for(let j=-1;j<=1;j++)f.mass(3.76*j,1.61,s*1.41,.15,3.26,.15,silver);
    f.mass(0,3.1,s*1.46,8.34,.34,.18,tint);
    f.mass(0,3.36,s*.77,8.32,.135,1.58,glass);
    for(let i=-3;i<=3;i++)f.box(1.16*i,3.45,s*.77,.085,.084,1.55,silver);
    f.mass(s*4.06,2.91,0,.15,.58,3.04,tint);
    f.sign(s*4.147,2.91,0,2.92,.53,p.name+"  "+p.exit,line+"호선",theme,s*Math.PI/2);
  }
  f.mass(0,3.464,0,8.38,.16,.22,silver);
  f.box(0,.12,0,7.88,.28,2.55,0x4d5457);
  for(let i=0;i<7;i++)f.box(-3.83+i*.26,.273,0,.064,.026,2.48,silver);
  f.lamp(0,3.16,0,6.6,.059,.22,0xf0faff);
  f.sign(0,3.04,-1.565,5.83,.48,line+"   "+p.name+"    ·    "+p.exit+"번 출구","",theme,Math.PI);
  f.mass(-4.6,2.32,-1.16,.24,4.65,.31,steel);
  f.mass(-4.6,4.09,-1.16,.24,1.56,1.11,tint);
  for(const s of [-1,1]){
    f.sign(-4.6+s*.125,4.39,-1.16,1.09,.92,line,"",theme,s*Math.PI/2);
    f.sign(-4.6+s*.125,3.63,-1.16,1.09,.58,p.exit+" 출구","",5,s*Math.PI/2);
  }
}
const junctions=[
 [-10599,"강창역","Gangchang Stn."],[-9349,"계명대역","Keimyung Univ."],
 [-7974,"성서산업단지역","Seongseo Industrial Complex"],[-7199,"이곡역","Igok Stn."],
 [-6016,"용산역","Yongsan Stn."],[-5176,"죽전네거리","Jukjeon Jct."],
 [-4287,"감삼역","Gamsam Stn."],[-3680,"두류네거리","Duryu Jct."],
 [-2784,"내당역","Naedang Stn."],[-2052,"반고개","Bangogae"]
];
function gantry(k,q){
  const f=k.frame(q.x,q.z,q.yaw);
  const c=0xb5bdbc;
  f.mass(0,4.24,0,.24,8.52,.24,c);
  f.mass(0,.83,0,.356,1.71,.356,steel);
  for(const h of [7.4,8.19])f.mass(0,h,-5,.174,.152,10.31,c);
  for(let i=0;i<9;i++)f.beam([0,7.4,-i],[0,8.19,-i-1],.047,c);
  f.mass(0,7.61,-5.72,.19,2.654,8.73,green);
  f.sign(-.115,7.56,-5.72,8.54,2.5,q.thru+"   ↑     "+q.name,q.en+"     150 m",3,-Math.PI/2);
  f.mass(0,5.93,-2.33,.17,.55,3.65,0x195db8);
  f.sign(-.1,5.93,-2.33,3.56,.54,"달구벌대로","Dalgubeol-daero",9,-Math.PI/2);
  for(const i of [-2.56,-5.7,-8.74]){
    f.box(-.29,8.99,i,.73,.082,.12,steel);
    f.lamp(-.62,8.945,i,.184,.052,.58,0xfff4d2);
  }
}
// Project directional signs on the approaching carriageway. Positions
// refer to the junction, not to a guessed straight line through its centre.
function directions(){
  const clear=createDaeguRoadClearance(roads);
  const signs=[],route=roads.filter(r=>r.name==="달구벌대로"&&!r.bridge&&r.kind==="street");
  for(const [at,name,en] of junctions)for(const sign of [-1,1]){
    const target=at-sign*145;
    let hit;
    for(const r of route){
      const spec=lanePlan(r);
      if(spec.count<3)continue;
      for(let i=1;i<r.points.length;i++){
        const a=r.points[i-1],b=r.points[i],dx=b.x-a.x,dz=b.z-a.z;
        if((a.x<target)===(b.x<target)||Math.abs(dx)<Math.abs(dz)||Math.sign(dx)!==sign)continue;
        const l=Math.hypot(dx,dz),roadZ=a.z+(target-a.x)*dz/dx;
        for(const shift of [0,-3,3,-6,6,-9,9]){
          const x=target+(shift*dx-dz*(spec.width*.5+1.32))/l,z=roadZ+(shift*dz+dx*(spec.width*.5+1.32))/l;
          if(nearStationFurniture(x,z)||!clear.isClear(x,z,.53,{accept:()=>true}))continue;
          hit={x,z,name,en,yaw:Math.atan2(-dz,dx),thru:sign>0?"도심":at< -9300?"다사":"성서"};
          break;
        }
      }
    }
    if(hit)signs.push(hit);
  }
  return signs;
}
export function avenueStops(k,item){
  const bins=new Map();
  for(const q of [...dalguStops,...directions()]){
    const ix=Math.floor(q.x/112),iz=Math.floor(q.z/112),id=ix*4096+iz;
    if(!bins.has(id))bins.set(id,[]);
    bins.get(id).push(q);
  }
  for(const list of bins.values())item(list[0].x,list[0].z,339,()=>{
    for(const q of list)(q.thru?gantry:q.exit?subway:shelter)(k,q);
  });
}
export function subwayEntrances(k,tile){
  eachStationFixture(tile,p=>{
    if(p.station&&Math.floor(p.x/SIZE)===tile.u&&Math.floor(p.z/SIZE)===tile.v)subway(k,p);
  });
}
// Some surveyed entrances sit behind the curb instead of on it. Connect
// the landing to the nearest sidewalk, clipped by the asphalt pass below.
const landings=new WeakMap();
function stationLanding(q){
  if(landings.has(q))return landings.get(q);
  const x=q.x-(q.compact?0:4)*Math.cos(q.yaw),z=q.z+(q.compact?0:4)*Math.sin(q.yaw);
  let result=null,gap=22;
  for(const road of roads){
    if(road.kind!=="street"||road.bridge)continue;
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1],b=road.points[i];
      if(Math.min(a.x,b.x)>x+38||Math.max(a.x,b.x)<x-38||
         Math.min(a.z,b.z)>z+38||Math.max(a.z,b.z)<z-38)continue;
      const dx=b.x-a.x,dz=b.z-a.z;
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));
      const u=a.x+dx*t-x,v=a.z+dz*t-z,d=Math.hypot(u,v),distance=d-road.width/2;
      if(distance<gap&&d>.01){
        gap=distance;
        const ratio=Math.max(0,distance+.5)/d;
        result=[x,z,x+u*ratio,z+v*ratio];
      }
    }
  }
  landings.set(q,result);
  return result;
}
export function stopPaving(g,tile,u,v,s){
  g.save();g.setTransform(s,0,0,s,-u*s,-v*s);
  eachStationFixture(tile,q=>{
    if(q.exit){
      const link=stationLanding(q);
      if(link){
        const [x,z,X,Z]=link;
        g.lineCap="round";g.beginPath();g.moveTo(x,z);g.lineTo(X,Z);
        g.strokeStyle="#bdb9ab";g.lineWidth=q.compact?2.1:3.9;g.stroke();
        g.strokeStyle="#d9bb63";g.lineWidth=.35;g.stroke();
      }
    }
    if(q.compact)return;
    g.save();g.translate(q.x,q.z);g.rotate(-q.yaw);
    const w=q.exit?12:9;
    g.fillStyle="#bdb9ab";g.fillRect(-w/2,-1.8,w,4.5);
    g.fillStyle="#d9bb63";g.fillRect(-w/2,1.91,w,.35);
    if(q.exit)g.fillRect(-4.65,-1.09,.53,3.32);
    g.restore();
  });
  g.restore();
}
