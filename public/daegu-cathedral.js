import {places} from "./daegu-sites.js";
import {localDaegu,daeguPoint} from "./region-coordinates.js";

// The room shares the street footprint. Leave a solid strip between inside
// and outside so that only the south doors can cross the facade.
export const church={x:places.gyesan.x,z:places.gyesan.z-31};
export const insideChurch=p=>Math.abs(p.x-church.x)<13.5&&Math.abs(p.z-church.z)<21;
export const churchDoor={...daeguPoint({x:church.x,z:church.z+22.7}),heading:180};
export const churchEntry={...daeguPoint({x:church.x,z:church.z+16.85}),heading:0,tilt:2};
export const altar={...daeguPoint({x:church.x,z:church.z-11}),heading:0};
const column=(x,z)=>Math.abs(x-7.3)<.76&&z>=-10.76&&z<=20.76&&Math.abs(z-5*Math.round(z/5))<.76;
export function churchFloor(p){
  const x=Math.abs(p.x-church.x),z=p.z-church.z;
  if(x>12.94||z>20.25||z< -12.64||column(x,z))return false;
  const row=Math.round((z+7.6)/1.72);
  return x<1.2||x>6.5||row<0||row>13||Math.abs(z+7.6-row*1.72)>.61;
}
export function churchCamera(p,height){
  const x=Math.abs(p.x-church.x),z=p.z-church.z;
  return x>13.04||Math.abs(z)>20.49||height>7.4||height<.09||column(x,z)||height<1.19&&!churchFloor(p);
}
export function churchAction(person){
  const p=localDaegu(person),x=Math.abs(p.x-church.x),z=p.z-church.z;
  if(x>2.82)return null;
  if(z>21&&z<24.65)return "enter";
  if(z>17.45&&z<21)return "exit";
  if(z< -8.47&&z>=-12.7)return "pray";
  return null;
}
