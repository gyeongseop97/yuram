import {daeguPoint} from "./region-coordinates.js";
export const riverStage={x:-11570,z:3300};
export const riverMic=daeguPoint(riverStage);
export const riverAudience={...daeguPoint({...riverStage,z:riverStage.z+4.25}),heading:0,name:"강정보 강변무대"};
export const tipValues=[500,1000,3000];
export const songLength=24000;
export const riverDistance=p=>Math.hypot(p.x-riverMic.x,p.y-riverMic.y);
