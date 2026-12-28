import {daeguPoint} from "./region-coordinates.js";

// Heading is clockwise from north. The curbside sign and the pedestrian
// arrival point are offset from the car, never at the driver's origin.
const lots=[
  ["station","동대구역",2863.1,-1104,5.2,-1],
  ["daegu","대구역 남쪽",145.43,-719.81,283.6],
  ["park","동성로 · 2·28공원",155.29,-95.96,10.1],
  ["jungang","중앙로역",-136.87,-203.76,7.6],
  ["banwoldang","반월당",-180.44,421.66,2.7],
  ["seomun","서문시장",-1475.59,-58.18,23.4],
  ["kim","김광석길",1113.86,806.62,216.8],
  ["sincheon","신천",1289.64,845.22,31.2],
  ["suseong","수성못 북쪽",2036.33,4427.89,52.5],
  ["apsan","앞산공원",-759.78,4951,250.7],
  ["dureau","두류공원",-3170.5,2434.46,212.7],
  ["gangjeong","강정보 디아크",-11528.9,3173.4,8.2,1]
];
export const carRentals=lots.map(([place,label,x,z,heading,side=1])=>{
  const a=heading*Math.PI/180,name=label+" 렌터카";
  const access=daeguPoint({x:x+2*side*Math.cos(a),z:z+2*side*Math.sin(a)});
  return {id:"car-"+place,place,name,x,z,heading,side,access,
    guide:{title:name,description:"무료로 차를 빌려 대구를 여행하세요. 다른 렌터카 지점에서도 반납할 수 있어요.",
      directions:"차 옆에서 빌린 뒤 타세요. 앞뒤로 가속·제동하고 뒤로 계속 당기면 후진해요. 달리다 커브에서 Shift 키나 화면의 드리프트 버튼을 길게 누르면 뒷바퀴가 미끄러져요. 놓으면 다시 접지력이 돌아와요."}};
});
export const rentalById=new Map(carRentals.map(r=>[r.id,r]));
// Metres in the vehicle frame, +Z forward, +X to the driver's left.
// The same dimensions define occupant positions, clearance and speed limits.
// Game tuning in SI units. Drive force is traction-limited at launch and
// power-limited at speed. Power is wheel watts per kilogram, drag is per m.
export const carSpecs={
  suv:{name:"SUV",width:1.69,length:3.65,seatX:.34,seatY:.58,frontZ:.035,rearZ:-.76,capacity:4,kph:125,mass:1740,acceleration:4.15,power:63,drag:.00034,brake:10.2,axle:2.21,driftAngle:.45},
  sedan:{name:"세단",width:1.78,length:4.16,seatX:.36,seatY:.45,frontZ:.09,rearZ:-.81,capacity:4,kph:145,mass:1510,acceleration:4.8,power:75,drag:.00029,brake:10.85,axle:2.57,driftAngle:.52},
  sport:{name:"오픈 스포츠카",width:1.84,length:4.09,seatX:.385,seatY:.445,frontZ:-.15,rearZ:null,capacity:2,kph:200,mass:1350,acceleration:10.2,power:277,drag:.00027,brake:11.55,axle:2.48,driftAngle:.59},
  box:{name:"오프로더",width:1.94,length:4.82,seatX:.405,seatY:.655,frontZ:.145,rearZ:-.83,capacity:4,kph:165,mass:2430,acceleration:6.25,power:149,drag:.00043,brake:10.3,axle:2.87,driftAngle:.427,roughFactor:.54},
  coupe:{name:"스포츠 쿠페",width:1.86,length:4.52,seatX:.377,seatY:.419,frontZ:-.134,rearZ:null,capacity:2,kph:215,mass:1440,acceleration:9.3,power:259,drag:.00023,brake:11.8,axle:2.46,driftAngle:.554,roughFactor:1.18},
  mini:{name:"미니 해치백",width:1.76,length:3.94,seatX:.344,seatY:.508,frontZ:.083,rearZ:-.727,capacity:4,kph:150,mass:1190,acceleration:5.7,power:95,drag:.00031,brake:10.75,axle:2.56,driftAngle:.504},
  gt:{name:"전기 GT",width:1.96,length:4.96,seatX:.39,seatY:.408,frontZ:.015,rearZ:-.925,capacity:4,kph:235,mass:2230,acceleration:10.6,power:309,drag:.000205,brake:11.7,axle:2.9,driftAngle:.522,roughFactor:1.13,throttleTime:.055,regen:.95},
  cross:{name:"크로스오버",width:1.84,length:4.44,seatX:.37,seatY:.571,frontZ:.11,rearZ:-.795,capacity:4,kph:190,mass:1685,acceleration:5.98,power:127,drag:.00035,brake:11,axle:2.69,driftAngle:.481,roughFactor:.77},
  evy:{name:"에어 Y",width:1.92,length:4.79,seatX:.389,seatY:.535,frontZ:.097,rearZ:-.86,capacity:4,kph:205,mass:2005,acceleration:8.15,power:224,drag:.000235,brake:11.45,axle:2.89,driftAngle:.49,roughFactor:.87,throttleTime:.066,regen:.85},
  peak:{name:"피크 터보",width:1.96,length:4.93,seatX:.4,seatY:.582,frontZ:.134,rearZ:-.855,capacity:4,kph:228,mass:2170,acceleration:8.9,power:266,drag:.00029,brake:11.85,axle:2.89,driftAngle:.512,roughFactor:.72},
  wagon:{name:"투어링 왜건",width:1.86,length:4.77,seatX:.373,seatY:.477,frontZ:.067,rearZ:-.863,capacity:4,kph:181,mass:1620,acceleration:6.12,power:146,drag:.00028,brake:11,axle:2.81,driftAngle:.505},
  retro:{name:"클래식 GT",width:1.78,length:4.33,seatX:.36,seatY:.435,frontZ:-.113,rearZ:null,capacity:2,kph:176,mass:1290,acceleration:6.75,power:139,drag:.00033,brake:10.9,axle:2.5,driftAngle:.552}
};
export const validCarModel=model=>typeof model==="string"&&Object.hasOwn(carSpecs,model);
export const carSpec=model=>validCarModel(model)?carSpecs[model]:carSpecs.suv;
// The visible rim and the driver's arm targets share one steering column.
export const handwheel={height:.418,depth:.395,tilt:.24,radius:.153,ratio:2.21};
export const maxCarSpeed=Math.max(...Object.values(carSpecs).map(s=>s.kph))/3.6;
export const canCamp=model=>model==="suv"||model==="box"||model==="cross"||model==="evy"||model==="peak"||model==="wagon";
export const isElectric=model=>model==="gt"||model==="evy";
export const carBoardDistance=3.65;
export const carBoardSpeed=.45;
export function cabinSeat(ride){
  const spec=carSpec(ride.model),seat=ride.seat??0;
  return {x:seat%2?-spec.seatX:spec.seatX,y:spec.seatY,z:seat>1?spec.rearZ:spec.frontZ};
}
