// 경주의 차도·골목 그물과 연석. 장면(gyeongju-scene.js)과 바닥 높이가 같은 구간을 쓴다.
// three 를 쓰지 않으므로 검증 스크립트에서도 불러올 수 있다.
import {roads,stationSquare} from "./gyeongju-layout.js";
import {streetNetwork,kerbContact,lineSections,gutter,kerbHeight} from "./street-kit.js";

// 겹쳐 그리는 면의 높이. 먼 곳에서 깊이 값이 겹쳐 깜박이지 않도록 8 mm 이상 띄운다.
// 차도가 골목과 흙길보다 위에 있어야 큰길 가장자리가 골목 포장에 가려지지 않는다.
export const streetLevels={walkBase:-.012,path:-.004,lane:.006,street:.016,marking:.025};
// 연석 앞면에서 보도 뒤끝까지의 폭과, 골목 가장자리에 놓는 낮은 경계석의 높이.
export const walkWidth=2,laneKerb=.07,plazaKerb=.04;
export const kerbedKind=kind=>kind==="street"||kind==="lane";

const centre=points=>({x:points.reduce((n,p)=>n+p.x,0)/points.length,z:points.reduce((n,p)=>n+p.z,0)/points.length});
let cached;
export function gyeongjuStreets(){
  if(cached)return cached;
  const busLane=roads.find(r=>r.kind==="street"&&r.name==="경주역 버스 진입로"),plaza=centre(stationSquare);
  const net=streetNetwork(roads,{kerbed:r=>kerbedKind(r.kind),opens:r=>r.kind==="path"});
  const cuts=roads.filter(r=>r.kind==="crossing"&&r.points.length>1)
    .map(r=>({a:r.points[0],b:r.points.at(-1),width:r.width}));
  // 승강장 쪽은 광장 가장자리가 연석이므로 버스 진입로의 그쪽 가장자리는 비워 둔다.
  const end=busLane.points.at(-1);
  const boarding=(road,at)=>road===busLane&&(
    // The last bend turns past the plaza centre. Keep its west edge flush
    // through the turn instead of starting a detached two-metre kerb.
    Math.hypot(at.x-end.x,at.z-end.z)<13?at.nx<0:
    (plaza.x-at.x)*at.nx+(plaza.z-at.z)*at.nz>0&&Math.hypot(plaza.x-at.x,plaza.z-at.z)<130);
  const sections=net.kerbs({
    edge:r=>r.kind==="street"?gutter:0,
    height:r=>r.kind==="street"?kerbHeight:laneKerb,
    paved:(r,side,at)=>r.kind!=="street"?0:boarding(r,at)?null:walkWidth,
    cuts
  });
  const [a,b]=[stationSquare[1],stationSquare[2]];
  const side=(plaza.x-a.x)*-(b.z-a.z)+(plaza.z-a.z)*(b.x-a.x)>0?1:-1;
  sections.push(...lineSections([a,b],{side,height:plazaKerb}));
  const contact=kerbContact(sections);
  // 장면이 납작한 띠 대신 연석과 함께 올려 그리는 보도.
  const walked=new Set(roads.filter(r=>r.kind==="street").map(r=>r.name+" 보도"));
  walked.add("경주역 승강장 맞은편 보도");
  cached={net,sections,busLane,boarding,walked,
    // 보도와 연석 위에서 발이 올라가는 높이.
    rise(x,z){
      const h=contact(x,z);
      return h>.001?h+streetLevels.street+.005:0;
    },
    // 차도 안인가. 횡단보도 줄무늬와 차선을 차도 안에만 그릴 때 쓴다.
    carriageway:(x,z,margin=0)=>net.space(x,z,s=>s.road.kind!=="street")<-margin
  };
  return cached;
}
