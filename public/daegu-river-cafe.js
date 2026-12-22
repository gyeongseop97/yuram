import {daeguPoint,localDaegu} from "./region-coordinates.js";

// The café is part of the outdoor world. The street, the tables, the
// service counter and the multiplayer seats all share this footprint.
export const riverCafe={x:-11986.76,z:2938.68,name:"물결창 리버뷰 카페"};
export const cafePoint=(x,z)=>({x:riverCafe.x+x,z:riverCafe.z+z});
export const cafeTables=[-7.2,-2.6,2,6.6];
export const cafeTableZ=3.75,cafeChairGap=1.18;
export const cafeDesk={x:-4.6,z:-3.6,w:7.2,d:1.2};
export const cafeBarista=cafePoint(cafeDesk.x,-4.95);
export const cafeEntrance={
  ...daeguPoint(cafePoint(11.75,0)),name:riverCafe.name,heading:270,
  category:"shop",district:"강정보",priority:3,
  guide:{title:riverCafe.name,description:"주차장 쪽 출입구로 들어오세요. 안쪽 카운터에서 음료와 디저트를 주문하고 강이 보이는 창가에서 쉬어 가세요."}
};
export const cafeCounter={
  ...daeguPoint(cafePoint(cafeDesk.x,-2.1)),name:riverCafe.name,heading:0,kind:"coffee",
  stock:["coffee","icedAmericano","cake","yakgwa"],actionLabel:"카페 메뉴"
};
export function cafeInside(p){
  return Math.abs(p.x-riverCafe.x)<10&&Math.abs(p.z-riverCafe.z)<7;
}
// Exclude exactly the two replaced west parcels and the parking parcel
// without changing the footprint indices used by the other districts.
export function cafeParcel({x,z}){
  return x===-11997.4&&z===2945.8||x===-11990.9&&z===2945||x===-11958.1&&z===2931.7;
}
export function cafeWall(p,pad=.34){
  const x=p.x-riverCafe.x,z=Math.abs(p.z-riverCafe.z);
  if(Math.abs(x)>10+pad||z>7+pad)return false;
  return z>=7-pad||x<=-10+pad||x>=10-pad&&z>=1.5-pad;
}
export function cafeBlocked(p){
  const x=p.x-riverCafe.x,z=p.z-riverCafe.z;
  if(Math.abs(x)>10.4||Math.abs(z)>7.4)return false;
  if(cafeWall(p))return true;
  if(Math.abs(z-cafeDesk.z)<cafeDesk.d/2+.28&&Math.abs(x-cafeDesk.x)<cafeDesk.w/2+.28)return true;
  if(z< -5.8&&x<.35)return true;
  if(x>8.3&&Math.abs(z)>5.15||x< -8.46&&z< -4.9)return true;
  const d=Math.abs(z-cafeTableZ);
  if(d>cafeChairGap+.71)return false;
  for(const t of cafeTables)if(Math.abs(x-t)<(d<.83?1.1:.72))return true;
  return false;
}
const entered=p=>cafeInside(localDaegu(p));
export function riverCafeBenches(floor){
  return cafeTables.map(x=>({
    ...daeguPoint(cafePoint(x,cafeTableZ)),entered,
    slots:[-1,1].map(side=>{
      const z=cafeTableZ+side*cafeChairGap;
      return {...daeguPoint(cafePoint(x,z)),heading:side>0?0:180,top:floor+.46,cafeFloor:floor,
        approach:daeguPoint(cafePoint(x+1.28,z))};
    })
  }));
}
