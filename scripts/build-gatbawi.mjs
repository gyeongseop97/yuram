// node scripts/build-gatbawi.mjs ways.json N35.tif
// ways.json contains [OSM way ID, tags, [[longitude,latitude],...]].
import {readSurface} from "./palgong-dem.mjs";
import {readFile,writeFile} from "node:fs/promises";
const [,,ways,tif]=process.argv,waysById=new Map(JSON.parse(await readFile(ways)).map(([id,,pts])=>[id,pts]));
const ground=readSurface(await readFile(tif),36);
const survey=[],mix=(a,b,t)=>a+(b-a)*t;
function add(x,z,kind){
 const p=survey.at(-1);
 const d=p?Math.hypot(x-p.x,z-p.z):0;
 if(p&&d<1.2)return;
 const steps=Math.max(1,Math.ceil(d/(kind===2?3:6)));
 for(let j=1;j<=steps;j++)survey.push({x:p?mix(p.x,x,j/steps):x,z:p?mix(p.z,z,j/steps):z,s:(p?.s??0)+d*j/steps,kind});
}
function append(coords,kind){
 for(const [lon,lat] of coords)add((lon-128.5955)*90310,(35.8689-lat)*110960,kind);
}
// Centre of the existing Baegan junction, both divided carriageways merged.
add(8575.899,-9441.305,0);
for(const id of [825849032,-428912253,-825849033,-825849034,-826334797,-176950566,176950570,886873253]){
 const pts=waysById.get(Math.abs(id)).slice();if(id<0)pts.reverse();
 append(id===825849032?pts.slice(1):id===886873253?pts.slice(0,9):pts,0);
}
append([[128.72790,35.97157],[128.72816,35.97136]],0);
const park=survey.length-1;
append(waysById.get(1127996392),1);
append(waysById.get(638509214).slice(0,-4),1);
const temple=survey.length-1;
append(waysById.get(130171460).slice(0,34),2);
append(waysById.get(1135854381).slice(0,7),2);
append([[128.73659,35.98153]],2);
const end=survey.length-1;
for(const [i,p] of survey.entries()){
 const r=p.kind===0?10:3;
 const near=survey.slice(Math.max(0,i-6),i+7),weights=near.map(a=>Math.exp(-.5*((a.s-p.s)/r)**2));
 const avg=k=>near.reduce((sum,q,j)=>sum+q[k]*weights[j],0)/weights.reduce((a,b)=>a+b);
 if(i&&i!==end&&i!==park){p.u=avg('x');p.v=avg('z');}
}
let s=0;
for(const [i,p] of survey.entries()){
 if(p.u){p.x=p.u;p.z=p.v;}
 const a=survey[i-1];
 if(i)s+=Math.hypot(p.x-a.x,p.z-a.z);
 p.s=s;p.raw=ground(p.x,p.z)-46.4583;
}
for(const [i,p] of survey.entries()){
 const r=p.kind===0?42:p.kind===1?18:13;
 let sum=0,total=0;
 for(const a of survey){
  if(Math.abs(a.s-p.s)>3*r)continue;
  const w=Math.exp(-.5*((a.s-p.s)/r)**2);
  total+=w;sum+=w*a.raw;
 }
 p.h=sum/total;
}
const lot=survey[park],hall=survey[temple],peak=survey[end],start=survey[0];
const bias=98.86-start.h;
const summit=852-46.4583;
for(const p of survey){
 if(p.s<=lot.s){
  p.h+=bias*Math.exp(-p.s/60);
  if(p.s<18)p.h=98.86;
 }else if(p.s>hall.s){
  const t=(p.s-hall.s)/(peak.s-hall.s);
  p.h=mix(hall.h,summit,t)*.73+.27*(p.h+(summit-peak.h)*t);
 }
 if(Math.abs(p.s-lot.s)<21)p.h=lot.h;
 if(peak.s-p.s<10)p.h=summit;
}
for(const list of [survey,survey.slice().reverse()])for(let i=1;i<list.length;i++){
 const a=list[i-1],b=list[i],limit=(a.kind===2||b.kind===2?.83:a.kind===1||b.kind===1?.33:.135)*Math.abs(b.s-a.s);
 b.h=Math.max(a.h-limit,Math.min(a.h+limit,b.h));
}
console.log([start,lot,hall,peak].map(p=>[p.x,p.z,p.h,p.s]));
const line=survey.map(p=>[+p.x.toFixed(2),+p.z.toFixed(2),+p.h.toFixed(3)]);
await writeFile(new URL('../public/gatbawi-line.js',import.meta.url),'// © OpenStreetMap contributors (ODbL), Copernicus DEM GLO-30. See ASSET-CREDITS.md.\nexport const parkingIndex='+park+',templeIndex='+temple+';\nexport const gatLine='+JSON.stringify(line)+';\n');