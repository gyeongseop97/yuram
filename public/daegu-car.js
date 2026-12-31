import {daeguPoint} from "./region-coordinates.js";

// Dedicated spaces in visitor lots and recessed bays. The sign and the walk-up
// arrival point are offset from the car, never at the driver's origin.
const lots=[
  ["station","동대구역",3103.674,-1283.95,73.72,1,"동대구역"],
  ["daegu","대구역",-23.876,-554.338,279.26,1,"대구역"],
  ["park","동성로 · 2·28공원",156.29,-90.96,10.09,1,null],
  ["jungang","중앙로 · 경상감영길",-384.487,-274.511,262.89,1,"경상감영길"],
  ["banwoldang","반월당",-179.44,434.66,2.74,1,null],
  ["seomun","서문시장",-1158.858,65.69,189.26,1,"서문시장"],
  ["kim","김광석길",1099.51,820.62,204.33,1,null],
  ["sincheon","신천",1298.64,836.22,31.85,1,null],
  ["suseong","수성못 북쪽",2017.793,4394.367,354.47,1,"수성못"],
  ["apsan","앞산공원",-780.78,4954.50,247.38,1,null],
  ["dureau","두류공원",-3285.48,1963.38,344.7,1,"두류공원"],
  ["gangjeong","강정보 디아크",-11544.38,3178.9,4.2,1,"디아크"]
];
export const carRentals=lots.map(([place,label,x,z,heading,side=1,parking])=>{
  const a=heading*Math.PI/180,name=label+" 렌터카";
  const access=daeguPoint({x:x+2*side*Math.cos(a),z:z+2*side*Math.sin(a)});
  return {id:"car-"+place,place,name,x,z,heading,side,access,parking,sin:Math.sin(a),cos:Math.cos(a),
    guide:{title:name,description:(parking?parking+" 주차장":"차도 옆 전용 주차칸")+"에서 자동차나 2인승 오토바이를 무료로 빌려 대구를 여행하세요. 다른 렌터카 지점에서도 반납할 수 있어요.",
      directions:"차 옆에서 빌린 뒤 타세요. 앞뒤로 가속·제동하고 뒤로 계속 당기면 후진해요. 달리다 커브에서 Shift 키나 화면의 드리프트 버튼을 길게 누르면 뒷바퀴가 미끄러져요. 놓으면 다시 접지력이 돌아와요."}};
});
// Same tapered access apron for tyre contact and the painted bay.
export const apronDepth=13;
export function apronContains(l,x,z){
  if(l.parking||Math.abs(x-l.x)>16||Math.abs(z-l.z)>16)return false;
  const across=(x-l.x)*l.cos+(z-l.z)*l.sin,along=(x-l.x)*l.sin-(z-l.z)*l.cos;
  return along>=-4&&along<=apronDepth&&across>=-5.6&&across<=1.75-.39*Math.max(0,along-4);
}
export const rentalById=new Map(carRentals.map(r=>[r.id,r]));
// Metres in the vehicle frame, +Z forward, +X to the driver's left.
// The same dimensions define occupant positions, clearance and speed limits.
// Game tuning in SI units. Drive force is traction-limited at launch and
// power-limited at speed. Power is wheel watts per kilogram, drag is per m.
export const carSpecs={
  suv:{name:"SUV",width:1.69,length:3.65,seatX:.34,seatY:.58,frontZ:.035,rearZ:-.76,capacity:4,drag:.00034,brake:10.2,axle:2.21,driftAngle:.45,roughFactor:.9},
  sedan:{name:"세단",width:1.78,length:4.16,seatX:.36,seatY:.45,frontZ:.09,rearZ:-.81,capacity:4,drag:.00029,brake:10.85,axle:2.57,driftAngle:.52},
  sport:{name:"오픈 스포츠카",width:1.84,length:4.09,seatX:.385,seatY:.445,frontZ:-.15,rearZ:null,capacity:2,drag:.00027,brake:11.55,axle:2.48,driftAngle:.59},
  box:{name:"오프로더",width:1.94,length:4.82,seatX:.405,seatY:.655,frontZ:.145,rearZ:-.83,capacity:4,drag:.00043,brake:10.3,axle:2.87,driftAngle:.427,roughFactor:.54},
  coupe:{name:"스포츠 쿠페",width:1.86,length:4.52,seatX:.377,seatY:.419,frontZ:-.134,rearZ:null,capacity:2,drag:.00023,brake:11.8,axle:2.46,driftAngle:.554,roughFactor:1.18},
  mini:{name:"미니 해치백",width:1.76,length:3.94,seatX:.344,seatY:.508,frontZ:.083,rearZ:-.727,capacity:4,drag:.00031,brake:10.75,axle:2.56,driftAngle:.504},
  gt:{name:"전기 GT",width:1.96,length:4.96,seatX:.39,seatY:.408,frontZ:.015,rearZ:-.925,capacity:4,drag:.000205,brake:11.7,axle:2.9,driftAngle:.522,roughFactor:1.13},
  cross:{name:"크로스오버",width:1.84,length:4.44,seatX:.37,seatY:.571,frontZ:.11,rearZ:-.795,capacity:4,drag:.000287,brake:11,axle:2.69,driftAngle:.481,roughFactor:.77},
  evy:{name:"에어 Y",width:1.92,length:4.79,seatX:.389,seatY:.535,frontZ:.097,rearZ:-.86,capacity:4,drag:.000235,brake:11.45,axle:2.89,driftAngle:.49,roughFactor:.87},
  peak:{name:"피크 터보",width:1.96,length:4.93,seatX:.4,seatY:.582,frontZ:.134,rearZ:-.855,capacity:4,drag:.00029,brake:11.85,axle:2.89,driftAngle:.512,roughFactor:.72},
  wagon:{name:"투어링 왜건",width:1.86,length:4.77,seatX:.373,seatY:.477,frontZ:.067,rearZ:-.863,capacity:4,drag:.000256,brake:11,axle:2.81,driftAngle:.505},
  retro:{name:"클래식 GT",width:1.78,length:4.33,seatX:.36,seatY:.435,frontZ:-.113,rearZ:null,capacity:2,drag:.00033,brake:10.9,axle:2.5,driftAngle:.552},
  bmw:{name:"BMW 3시리즈 · 330i",width:1.827,length:4.709,seatX:.376,seatY:.445,frontZ:.02,rearZ:-.91,capacity:4,drag:.000244,brake:11.45,axle:2.851,driftAngle:.548},
  trek:{name:"트레크 픽업",width:1.99,length:5.18,seatX:.412,seatY:.675,frontZ:.285,rearZ:null,capacity:2,drag:.00041,brake:10.35,axle:3.13,driftAngle:.443,roughFactor:.49},
  shuttle:{name:"웨이브 전기 미니밴",width:1.95,length:4.94,seatX:.404,seatY:.645,frontZ:.555,rearZ:-.65,capacity:4,drag:.000315,brake:10.56,axle:3.12,driftAngle:.421,roughFactor:.83},
  rally:{name:"스프린트 랠리",width:1.81,length:4.12,seatX:.36,seatY:.492,frontZ:.068,rearZ:-.78,capacity:4,drag:.000291,brake:11.47,axle:2.56,driftAngle:.579,roughFactor:.69},
  apex:{name:"에이펙스 V10",width:1.99,length:4.61,seatX:.414,seatY:.373,frontZ:-.145,rearZ:null,capacity:2,drag:.000231,brake:12.32,axle:2.7,driftAngle:.594,roughFactor:1.19},
  g80:{name:"제네시스 G80 · 3.5T",width:1.925,length:5.005,seatX:.389,seatY:.475,frontZ:.057,rearZ:-.945,capacity:4,drag:.000227,brake:11.16,axle:3.01,driftAngle:.489}
};

// Representative trims, not a factory ECU map. Per-gear full-load shift
// speeds (km/h) include the final ratio. EV output is peak, not continuous.
function tune(id,engine,cylinders,ps,mass,kph,hundred,redline,gears,acceleration,shiftTime,regen=0){
  const electric=!cylinders;
  Object.assign(carSpecs[id],{engine,cylinders,ps,mass,kph,hundred,redline,gears,acceleration,shiftTime,regen,
    power:ps*735.5*(electric?.94:.89)/mass,throttleTime:electric?.048:shiftTime>.2?.26:.171});
}
tune("suv","직렬 4기통 1.5",4,102,1110,140,15,6300,[47,86,127,163],1.738,.29);
tune("sedan","직렬 4기통 1.6",4,127,1250,195,11.6,6500,[51,88,125,158,184,219],2.411,.21);
tune("sport","V8 3.9 터보",8,670,1525,325,3,8000,[63,107,144,184,230,284,342],10.085,.065);
tune("box","V8 4.0 터보",8,585,2560,220,4.4,6500,[44,73,102,134,158,182,201,217,257],7.367,.13);
tune("coupe","수평대향 6기통 3.0",6,450,1515,308,3.5,7500,[65,111,151,187,224,269,299,352],8.876,.072);
tune("mini","직렬 4기통 2.0 터보",4,192,1280,233,6.7,6600,[50,88,119,157,189,217,251],4.806,.105);
tune("gt","듀얼 모터 · 후륜",0,952,2295,260,2.4,16000,[89,260],12.086,.076,1.35);
tune("cross","직렬 4기통 2.0 터보",4,218,1660,228,7.1,6500,[49,83,119,151,178,207,245],4.74,.112);
tune("evy","듀얼 모터",0,514,1997,201,4.8,17500,[201],6.018,0,1.61);
tune("peak","V8 4.0 터보",8,659,2220,305,3.3,6800,[58,99,132,169,205,245,284,338],9.946,.11);
tune("wagon","직렬 4기통 2.0 터보",4,258,1660,250,5.8,6800,[53,85,126,158,186,214,237,285],5.962,.135);
tune("retro","수평대향 6기통 3.2",6,231,1210,245,6.1,6500,[65,108,153,199,256],5.185,.31);
tune("bmw","직렬 4기통 2.0 터보",4,258,1545,250,5.8,6800,[54,88,129,162,190,219,241,290],5.622,.115);
tune("g80","V6 3.5 터보 AWD",6,380,1960,250,5.1,6500,[57,94,135,164,195,220,242,294],6.404,.158);

// Four original trims tuned for distinct rough-road, city and track handling.
tune("trek","V6 3.0 트윈터보",6,405,2325,180,6.6,6400,[43,70,96,121,143,160,176,207],4.825,.158);
tune("shuttle","싱글 모터 · 후륜",0,286,2380,160,8.2,15100,[160],3.719,0,1.48);
tune("rally","직렬 3기통 1.6 터보 AWD",3,304,1320,230,5.2,7200,[55,92,135,178,215,269],5.925,.117);
tune("apex","V10 5.2 미드십",10,640,1460,331,2.9,8650,[68,109,149,194,244,296,351],10.446,.058);

// Short first ratios give the two low-output engines more initial wheel torque.
carSpecs.suv.launch=3.28;
carSpecs.sedan.launch=1.73;
for(const spec of Object.values(carSpecs)){
  const response=.65+(spec.driftAngle-.505)*2.65-(spec.seatY-.465)*1.82;
  spec.stiffness=Math.min(1,Math.max(0,response));
}

// A shared one-based gear index and revs for physics, sound and both dials.
// Weak keys keep transient drivetrain telemetry out of player network snapshots.
export const localGear=new WeakMap();
// Only local presentation uses this. No per-frame weather packets.
export const localCabin=new WeakMap();
// Use room time so the exterior lamps, cluster and passengers share one phase.
export const indicatorPhase=time=>time%790<414;
export function cabinExposure(ride){
  if(ride?.kind!=="car")return 1;
  const controls=ride.controls??0;
  if(ride.model==="sport"&&!(controls&16))return 1;
  const own=ride.driver&&ride.pane!==undefined?ride.pane:!!(controls&8);
  return own?.9:localCabin.get(ride)?.otherOpen?.34:0;
}
export function gearFor(spec,kph,prev=1,load=1){
  // Light throttle upshifts sooner. Full throttle kicks down without
  // exceeding the redline. The two-speed rear drive uses a fixed schedule.
  if(spec.cylinders)kph/=.56+.44*load*load;
  const a=spec.gears;
  let gear=Math.min(a.length,Math.max(1,prev));
  while(gear<a.length&&kph>=a[gear-1])gear++;
  while(gear>1&&kph<a[gear-2]*.83)gear--;
  return gear;
}
export function engineRpm(spec,kph,gear){
  const ratio=kph/spec.gears[gear-1];
  return Math.min(spec.redline,Math.max(spec.cylinders?815:0,spec.redline*ratio));
}
export const validCarModel=model=>typeof model==="string"&&Object.hasOwn(carSpecs,model);
export const carSpec=model=>validCarModel(model)?carSpecs[model]:carSpecs.suv;
// The visible rim and the driver's arm targets share one steering column.
export const handwheel={height:.438,depth:.395,tilt:.24,radius:.153,ratio:2.21};
// More readable small steering corrections at speed, limited by arm reach at lock.
export const wheelTurn=steer=>1.26*Math.tanh((steer||0)*4.8);
export const maxCarSpeed=Math.max(...Object.values(carSpecs).map(s=>s.kph))/3.6;
export const canCamp=model=>model==="suv"||model==="box"||model==="cross"||model==="evy"||model==="peak"||model==="wagon"||model==="shuttle"||model==="rally";
export const isElectric=model=>carSpecs[model]?.cylinders===0;
export const carBoardDistance=3.65;
export const carBoardSpeed=.45;
export function cabinSeat(ride){
  const spec=carSpec(ride.model),seat=ride.seat??0;
  return {x:seat%2?-spec.seatX:spec.seatX,y:spec.seatY,z:seat>1?spec.rearZ:spec.frontZ};
}
