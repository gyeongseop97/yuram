import {pulse,cafe} from "./daegu-fronts.js";
// Local tangent plane in metres. +Z points south. One location index for
// transport, shopping, street signs, jobs, city maps and collision tests.
export const bounds={minX:-6000,maxX:6000,minZ:-3000,maxZ:9000};
export const project=(lat,lon)=>({x:Math.round((lon-128.5955)*903100)/10,z:Math.round((35.8689-lat)*1109600)/10});
const point=(lat,lon,name,heading=0,district=name)=>({...project(lat,lon),name,heading,district});
export const mast={x:-2639.38,z:1708.3};
export const cableBase=project(35.82434,128.58699),cableTop=project(35.82227,128.57919);
export const places={
 station:point(35.87867,128.62696,"동대구역"),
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
 dureau:point(35.84741,128.55881,"두류공원",35),
 tower:{...mast,z:mast.z+29,name:"83타워",heading:0,district:"두류공원"},
 daegu:point(35.87565,128.59709,"대구역"),
 myeongdeok:point(35.85694,128.59001,"명덕역"),
 marketRail:point(35.8697,128.5823,"서문시장역",270),
 cheongna:point(35.86438,128.58236,"청라언덕역"),
 namsan:point(35.85667,128.58343,"남산역"),
 geondeul:point(35.85539,128.59965,"건들바위역"),
 daebong:point(35.855005,128.60636,"대봉교역"),
 beom:point(35.85433,128.61603,"수성시장역",270)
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
export const railStops=["marketRail","cheongna","namsan","myeongdeok","geondeul","daebong","beom"];
export function nearestPlace(p){
 let best=places.dongseong,min=Infinity;
 for(const q of Object.values(places)){
   const d=(p.x-q.x)**2+(p.z-q.z)**2;
   if(d<min){best=q;min=d;}
 }
 return best;
}
