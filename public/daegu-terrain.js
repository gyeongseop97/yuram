// Local metres. x=(lon-128.5955)*90310, z=(35.8689-lat)*110960.
// EGM2008 heights in metres estimated from filtered Copernicus GLO-30 data.
import * as city from "./daegu-elevations.js";
import * as extension from "./daegu-west-elevations.js";
export {terrainCredit,terrainLicense} from "./daegu-elevations.js";

function unpack({packed:data,width}){
  const src=atob(data),heights=new Int16Array(width*width);
  let pos=0;
  for(let k=0;k<heights.length;k++){
    const x=k%width;
    const pred=(x?heights[k-1]:0)+(k>=width?heights[k-width]:0)-(x&&k>=width?heights[k-width-1]:0);
    let u=0,shift=0,b;
    do{
      if(pos>=src.length||shift>14)throw Error("Corrupt Daegu elevation grid");
      b=src.charCodeAt(pos++);u|=(b&127)<<shift;shift+=7;
    }while(b&128);
    heights[k]=pred+((u>>>1)^-(u&1));
  }
  if(pos!==src.length)throw Error("Unexpected Daegu elevation grid size");
  return heights;
}
const base=unpack(city),extra=unpack(extension);

// Bilinear lookup has no per-frame allocation. Clamp distant scenery to the
// last surveyed sample. Interior levels have their own separate surface.
export function elevation(x,z){
  const westward=x<city.west;
  const heights=westward?extra:base;
  const {width,west,north,step}=westward?extension:city;
  const u=Math.min(width-1,Math.max(0,(x-west)/step));
  const v=Math.min(width-1,Math.max(0,(z-north)/step));
  const i=Math.min(width-2,Math.floor(u)),j=Math.min(width-2,Math.floor(v));
  const k=j*width+i,du=u-i,dv=v-j;
  const a=heights[k]+(heights[k+1]-heights[k])*du;
  const b=heights[k+width]+(heights[k+width+1]-heights[k+width])*du;
  return (a+(b-a)*dv)*.125;
}
