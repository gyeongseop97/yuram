// Offline only. Export GIS건물통합정보 footprints in WGS84 longitude,
// latitude after checking redistribution rights and joining the height
// (metres) and above-ground storey fields from 건축물대장 표제부.
// node scripts/match-palgong-heights.mjs buildings.geojson heightKey storeysKey sourceCredit [output.js]
// https://www.data.go.kr/data/15123970/openapi.do
// https://www.data.go.kr/data/15044720/fileData.do
// A parcel is not a building footprint. Do not use lot boundaries or DEM
// elevation in place of a building polygon or the surveyed building height.
import {readFileSync,writeFileSync} from "node:fs";
import {passLots} from "../public/palgong-lots.js";
const [input,heightKey,floorKey,credit,out]=process.argv.slice(2);
if(!input||!heightKey||!floorKey||!credit||/[\r\n\u2028\u2029]/.test(credit))
  throw Error("Expected GeoJSON, height and floor field names, and one-line attribution");
const data=JSON.parse(readFileSync(input,"utf8"));
const grid=new Map(),key=(x,z)=>Math.floor(x/20)+":"+Math.floor(z/20);
for(const [i,[x,z]] of passLots.entries()){
  const id=key(x/10,z/10);
  if(!grid.has(id))grid.set(id,[]);
  grid.get(id).push(i);
}
const matches=new Map();
for(const {properties,geometry:g} of data.features){
  const h=Number(properties?.[heightKey]),levels=Number(properties?.[floorKey]);
  if(!(h>=2&&h<=250&&Number.isInteger(levels)&&levels>=1&&levels<=60&&h/levels>=2&&h/levels<=10))continue;
  const poly=g?.type==="Polygon"?g.coordinates:g?.type==="MultiPolygon"&&g.coordinates.length===1?g.coordinates[0]:null;
  if(!poly||poly.length!==1||poly[0].length<4)continue;
  const ring=poly[0].map(([x,y])=>{
    if(!(x>124&&x<132&&y>32&&y<40))throw Error("Expected Korean WGS84 longitude and latitude");
    return [(x-128.5955)*90310,(35.8689-y)*110960];
  });
  let area=0,X=0,Z=0;
  for(const [i,[x,z]] of ring.entries()){
    const [u,v]=ring[(i+1)%ring.length],w=x*v-u*z;
    X+=(x+u)*w;Z+=(z+v)*w;area+=w;
  }
  if(Math.abs(area)<40)continue;
  X/=3*area;Z/=3*area;
  const candidates=[];
  for(const dx of [-20,0,20])for(const dz of [-20,0,20]){
    for(const i of grid.get(key(X+dx,Z+dz))??[]){
      const [x,z,w,d,,yaw]=passLots[i],c=Math.cos(yaw/1000),s=Math.sin(yaw/1000);
      if(Math.hypot(X-x/10,Z-z/10)>2.5||Math.abs(area)*50/(w*d)<.72)continue;
      // Conservative match: centroid close and the entire surveyed outline
      // inside the expanded oriented footprint, including the short sides.
      if(ring.every(([u,v])=>{
        const a=u-x/10,b=v-z/10;
        return Math.abs(a*c-b*s)<w/20+.9&&Math.abs(a*s+b*c)<d/20+.9;
      }))candidates.push(i);
    }
  }
  if(candidates.length!==1)continue;
  const i=candidates[0];
  matches.set(i,matches.has(i)?null:[Math.round(h*10),levels]);
}
let count=0;
const result=passLots.map((row,i)=>{
  const match=matches.get(i);
  if(!match)return row;
  count++;
  const copy=row.slice();copy[4]=match[0];copy[7]=match[1];return copy;
});
console.log(count,"unambiguous matches of",passLots.length);
if(out&&count){
  const pre=readFileSync(new URL("../public/palgong-lots.js",import.meta.url),"utf8").split("export const passLots=")[0];
  writeFileSync(out,pre+"// Heights and floors: "+credit+"\nexport const passLots="+JSON.stringify(result)+";\n",{flag:"wx"});
}
