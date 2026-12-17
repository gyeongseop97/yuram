import {daeguPoint} from "./region-coordinates.js";

// Fictional rental locations on the pedestrian side of the road. Headings
// point away from the rack, in the same compass frame used by riders.
const racks=[
  ["east-station","동대구역 광장",2874.78,-1075.94,165.1],
  ["daegu-station","대구역 남쪽",136.95,-723.02,193.6],
  ["dongseong","동성로6길",-14.63,103.31,94.7],
  ["park","2·28기념중앙공원",189.13,-80.42,23.5],
  ["gyodong","교동4길",378.21,-536.54,285.6],
  ["banwoldang","반월당",-203.78,394.88,12.5],
  ["seomun","서문시장",-1405.98,-22.61,175],
  ["kim","김광석길",1115.62,799.19,100.7],
  ["sincheon","신천 산책로",1283.1,860.73,43.4],
  ["lake","수성못 북쪽",2098.22,4471.4,183.4]
];

const cells=new Map(),cell=(x,z)=>Math.floor(x/32)*1024+Math.floor(z/32);
export const daeguBikeDocks=racks.map(([id,label,x,z,heading])=>{
  const angle=heading*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  const point=(u,v)=>({x:x+u*c+v*s,z:z+u*s-v*c});
  const footprint=[[-2.22,-1.08],[2.22,-1.08],[2.22,1.08],[-2.22,1.08]].map(([u,v])=>point(u,v));
  for(let i=Math.floor((x-2.5)/32);i<=Math.floor((x+2.5)/32);i++){
    for(let j=Math.floor((z-2.5)/32);j<=Math.floor((z+2.5)/32);j++){
      const key=i*1024+j;
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push({x,z,c,s});
    }
  }
  const access=daeguPoint(point(0,3.2)),name=label+" 유람자전거";
  return {id:"dg-"+id,name,area:"daegu",...daeguPoint({x,z}),heading,access,footprint,
    guide:{title:name,description:"대구를 자전거로 둘러보세요. 대구의 다른 유람자전거 대여소에서도 반납할 수 있어요.",
      directions:"자전거 앞에서 빌리기를 누르세요. 도중에 내리면 10분 안에 세워 둔 곳에서 다시 탈 수 있어요."}};
});

export function insideDaeguBikeRack(p){
  const near=cells.get(cell(p.x,p.z));
  if(!near)return false;
  for(const {x,z,c,s} of near){
    const dx=p.x-x,dz=p.z-z;
    if(Math.abs(dx*c+dz*s)<2.22&&Math.abs(dx*s-dz*c)<1.08)return true;
  }
  return false;
}
