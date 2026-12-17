import {daeguPoint} from "./region-coordinates.js";

// Heading is clockwise from north. The curbside sign and the pedestrian
// arrival point are offset from the car, never at the driver's origin.
const lots=[
  ["station","동대구역",2844.65,-1077,185.2,-1],
  ["daegu","대구역 남쪽",145.43,-719.81,283.6],
  ["park","동성로 · 2·28공원",155.29,-95.96,10.1],
  ["jungang","중앙로역",-136.87,-203.76,7.6],
  ["banwoldang","반월당",-180.44,421.66,2.7],
  ["seomun","서문시장",-1475.59,-58.18,23.4],
  ["kim","김광석길",1113.86,806.62,216.8],
  ["sincheon","신천",1289.64,845.22,31.2],
  ["suseong","수성못 북쪽",2036.33,4427.89,52.5],
  ["apsan","앞산공원",-759.78,4951,250.7],
  ["dureau","두류공원",-3170.5,2434.46,212.7]
];
export const carRentals=lots.map(([place,label,x,z,heading,side=1])=>{
  const a=heading*Math.PI/180,name=label+" 렌터카";
  const access=daeguPoint({x:x+2*side*Math.cos(a),z:z+2*side*Math.sin(a)});
  return {id:"car-"+place,place,name,x,z,heading,side,access,
    guide:{title:name,description:"무료로 차를 빌려 대구를 여행하세요. 다른 렌터카 지점에서도 반납할 수 있어요.",
      directions:"차 옆에서 빌린 뒤 타세요. 앞뒤로 가속·제동하고 뒤로 계속 당기면 후진해요. 좌우로 방향을 바꿔 보세요."}};
});
export const rentalById=new Map(carRentals.map(r=>[r.id,r]));
export const maxCarSpeed=15.8;
