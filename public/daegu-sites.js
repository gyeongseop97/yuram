import {pulse,cafe} from "./daegu-fronts.js";
// Local tangent plane in metres. +Z points south. One location index for
// transport, shopping, street signs, jobs, city maps and collision tests.
export const bounds={minX:-13000,maxX:6000,minZ:-3000,maxZ:9000};
export const project=(lat,lon)=>({x:Math.round((lon-128.5955)*903100)/10,z:Math.round((35.8689-lat)*1109600)/10});
const point=(lat,lon,name,heading=0,district=name)=>({...project(lat,lon),name,heading,district});
export const mast={x:-2639.38,z:1708.3};
export const cableBase=project(35.82434,128.58699),cableTop=project(35.82227,128.57919);
export const places={
 // The walkable east square faces the chamfered entrance. The road deck
 // runs alongside the station, west of this point.
 station:point(35.8788045,128.6281653,"동대구역",51),
 jungang:point(35.87074,128.59410,"중앙로역",90),
 dongseong:{x:-47,z:25,name:"동성로",heading:210,district:"동성로"},
 square:{x:-4.6,z:-25.9,name:"동성로28 아트스퀘어",heading:0,district:"동성로"},
 club:{...pulse.access,name:pulse.name,district:"동성로 클럽골목"},
 venue:{x:0,z:20,name:"반짝상가",heading:90,district:"동성로"},
 banwoldang:point(35.86521,128.59345,"반월당",45),
 park:point(35.86973,128.59771,"2·28기념중앙공원"),
 gyodong:point(35.87368,128.59991,"교동",90),
 samdeok:point(35.86499,128.60441,"삼덕동",90),
 kim:point(35.86187,128.60768,"김광석 다시그리기길",198),
 sincheon:point(35.86101,128.61026,"신천",90),
 seomun:point(35.86913,128.5798,"서문시장"),
 gyesan:point(35.86766,128.58784,"근대골목 · 계산성당"),
 suseong:point(35.82854,128.61849,"수성못",180),
 apsan:{...cableBase,name:"앞산",heading:255,district:"앞산"},
 dureau:{x:-3160,z:1972,name:"두류공원",heading:76,district:"두류공원"},
 tower:{...mast,z:mast.z+29,name:"83타워",heading:0,district:"두류공원"},
 daegu:point(35.87565,128.59709,"대구역"),
 myeongdeok:point(35.85694,128.59001,"명덕역",297),
 marketRail:point(35.8697,128.5823,"서문시장역",193),
 cheongna:point(35.86438,128.58236,"청라언덕역",12),
 namsan:point(35.85667,128.58343,"남산역",333),
 geondeul:point(35.85539,128.59965,"건들바위역",307),
 daebong:point(35.855005,128.60636,"대봉교역",283),
 beom:point(35.85433,128.61603,"수성시장역",289),
 // Street entrances alongside the station footprints on the in-map part of Line 3.
 gongdan:{x:-3779.8,z:-2563.6,name:"공단역",heading:324,district:"공단역"},
 manpyeong:{x:-3106.9,z:-2328.2,name:"만평역",heading:273,district:"만평역"},
 paldal:{x:-2494.3,z:-2220.5,name:"팔달시장역",heading:242,district:"팔달시장역"},
 wondae:{x:-1911.6,z:-2109.9,name:"원대역",heading:257,district:"원대역"},
 bukgu:{x:-1267.8,z:-1653.8,name:"북구청역",heading:191,district:"북구청역"},
 dalseong:{x:-1209,z:-752.4,name:"달성공원역",heading:174,district:"달성공원역"},
 stadium:{x:2683.4,z:1833.8,name:"수성구민운동장역",heading:8,district:"수성구민운동장역"},
 children:{x:2619.4,z:2635.3,name:"어린이세상역",heading:9,district:"어린이세상역"},
 hwanggeum:{x:2570.6,z:3310.5,name:"황금역",heading:9,district:"황금역"},
 lakeRail:{x:2505,z:4170,name:"수성못역",heading:10,district:"수성못역"},
 jisan:{x:3292.3,z:4845.1,name:"지산역",heading:136,district:"지산역"},
 beommul:{x:4033,z:5323.5,name:"범물역",heading:269,district:"범물역"},
 yongji:{x:4595.3,z:5613.8,name:"용지역",heading:247,district:"용지역"}
};
// The same entrance coordinates drive the 3D canopy and travel prompt.
export const metroEntrances={
  banwoldang:{x:-175.1,z:407.3,yaw:.54,name:"반월당역",number:"22"},
  jungang:{x:-133.7,z:-197.3,yaw:-.142,name:"중앙로역",number:""}
};
export const spot=(p,dx,dz)=>({x:p.x+dx,z:p.z+dz});
export const stage={x:-4.6,z:-31.6,yaw:.43};
export const stagePillars=[[-2.45,1.65],[2.45,1.65],[0,-2.35]].map(([u,v])=>{
  const c=Math.cos(stage.yaw),s=Math.sin(stage.yaw);
  return {u,v,x:stage.x+c*u+s*v,z:stage.z-s*u+c*v};
});
export const plaza=cafe.access;
export const coffee=spot(places.suseong,-31,-8);
export const railStops=[
 "gongdan","manpyeong","paldal","wondae","bukgu","dalseong",
 "marketRail","cheongna","namsan","myeongdeok","geondeul","daebong","beom",
 "stadium","children","hwanggeum","lakeRail","jisan","beommul","yongji"
];
export function nearestPlace(p){
 let best=places.dongseong,min=Infinity;
 for(const q of Object.values(places)){
   const d=(p.x-q.x)**2+(p.z-q.z)**2;
   if(d<min){best=q;min=d;}
 }
 return best;
}
