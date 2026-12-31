import {westParking,serviceStations,crestLevel} from "./daegu-west-service.js";
export const arc={x:-11510,z:3338.6,grade:crestLevel,roof:19.4};
export const riverHire={x:-11553,z:3242};
export const summit={x:-11516,z:3339};
export const arcDoor={x:-11523.2,z:3339};
export const plaza=[{...westParking,heading:160,description:"차를 세워 두고 남쪽 산책로를 따라가면 대여소와 디아크가 나와요."},
  {...riverHire,name:"강정보 강변 대여소",heading:180,description:"4인 전동 카트, 2인 포뮬러 카트, 오토바이와 2인 자전거를 빌려 보세요. 정차하면 친구도 탈 수 있어요. 내려도 탈것은 그 자리에 남아요. 다시 타거나 탈것 옆 또는 대여소에서 반납하세요."},
  {...arcDoor,name:"디아크 문화관",heading:90,category:"culture",priority:1,description:"낙동강과 금호강이 만나는 곳에 자리한 물 문화관이에요. 서쪽 입구로 가면 옥상 전망대와 카페로 올라갈 수 있어요."},
  {x:-11570,z:3302,name:"강변 버스킹",description:"마이크 앞에서 공연하거나 연주를 듣고 팁을 건네 보세요."},
  {x:-11574,z:3332,name:"강변 피크닉 잔디밭",category:"park",description:"잔디 위에서 ‘돗자리·의자 펴기’를 누르면 접이식 의자가 두 개 나와요. 남동쪽 강변 치맥에서 치킨과 음료를 사서 친구와 나눠 보세요."},
  {x:-11991.43,z:2976.42,name:"강정보 인증센터",category:"culture",description:"자전거길을 따라 남서쪽으로 가면 낙동강을 가로지르는 보가 나와요."},
  {x:-12154.08,z:3139.27,name:"강정고령보",heading:224,priority:1,category:"culture",description:"낙동강 위 자전거길에서 수문과 양쪽 강변을 내려다보세요."}];
export const boulevard=[
  [-6016.35,2200.36,"용산역"],[-7198.75,2029.38,"이곡역"],[-7974.06,1906.54,"성서산업단지역"],
  [-9348.96,1927.76,"계명대역"],[-9785.94,1815.89,"계명대학교 성서캠퍼스"],[-10598.14,1751.18,"강창역"],
  [-11176,1679,"강창교"]
].map(([x,z,name])=>({x,z,name,heading:280,description:name==="강창교"?"금호강을 건너 다사 쪽으로 이어지는 다리예요. 강을 건너 남쪽으로 가면 강정보가 나와요.":"달구벌대로를 따라 서쪽으로 달리면 강창교와 강정보로 갈 수 있어요."}));
for(const p of serviceStations)boulevard.push({...p,priority:4,description:"표지판 아래에 차를 세우고 주유·충전, 손세차, 정비를 이용하세요."});
export function westDistrict({x,z}){
  if(x<-11000&&z>2250)return "강정보";
  if(x<-11000)return x<-11352?"다사":"강창교";
  if(x<-8850)return "계명대·강창";
  if(x<-5400)return "성서·이곡";
}
// A banked apron, sharing its height field with the walkable grass mesh.
export function hill(x,z){
  const r=((x-arc.x)/41)**2+((z-arc.z)/55)**2;
  if(r>=1)return 0;
  const t=Math.min(1,(1-r)*1.35);
  return 4*t*t*(3-2*t);
}
export function arcWall(x,z){
  return x<-11493&&x>-11527&&((x-arc.x)/11.7)**2+((z-arc.z)/23)**2<1;
}

// The rental menu, controller, seat transforms and room limits use one fleet.
// Seat coordinates are in metres relative to the axle midpoint, nose along -Z.
export const riverFleet={
  cart:{name:"전동 카트",kph:40,turn:92,accel:5.2,halfWidth:.76,seats:[[-.366,-.43],[.366,-.43],[-.366,.55],[.366,.55]]},
  formula:{name:"포뮬러 카트",kph:72,turn:128,accel:10,halfWidth:.76,seats:[[-.346,.108],[.346,.108]]},
  moto:{name:"오토바이",kph:65,turn:113,accel:8.5,halfWidth:.19,seats:[[0,-.18],[0,.398]]},
  tandem:{name:"2인 자전거",kph:36,turn:86,accel:3.8,halfWidth:.15,seats:[[0,-.46],[0,.498]]}
};
// Both motorcycles share a rig and two seat slots. Keep the river kiosk's
// speed and local boundary separate from the road rental.
export const roadMoto={...riverFleet.moto,name:"스포츠 오토바이",kph:150,turn:118,accel:9.2,
  width:.74,length:2.18,halfWidth:.37};
export const rentalFleet={...riverFleet,roadMoto};
export const isRiverRide=r=>typeof r?.kind==="string"&&Object.hasOwn(rentalFleet,r.kind);
export const riverZone=p=>p.x>=-12545&&p.x<=-11360&&p.z>=2900&&p.z<=3620;
export function riverPosition(p,r,seat=r.seat){
  const a=p.heading*Math.PI/180,[u,v]=rentalFleet[r.kind].seats[seat];
  return {x:p.x+u*Math.cos(a)-v*Math.sin(a),y:p.y+u*Math.sin(a)+v*Math.cos(a),heading:p.heading};
}
