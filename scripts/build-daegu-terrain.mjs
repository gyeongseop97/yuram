// Usage: node scripts/build-daegu-terrain.mjs [path to the N35 E128 Copernicus COG]
// No raster libraries or services are required at game time.
import {readFile,writeFile} from "node:fs/promises";
import {inflateSync} from "node:zlib";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";

const url="https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N35_00_E128_00_DEM/Copernicus_DSM_COG_10_N35_00_E128_00_DEM.tif";
const licence="https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM";
const credit="produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 "+
  "provided under COPERNICUS by the European Union and ESA; all rights reserved.";
async function load(){
  if(process.argv[2])return readFile(process.argv[2]);
  const r=await fetch(url);
  if(!r.ok)throw Error("Could not fetch Copernicus N35 E128 ("+r.status+")");
  return Buffer.from(await r.arrayBuffer());
}

// Decode only the GLO-30 COG format described by AWS, including its floating
// point predictor. Verify tags so another format can never become silent noise.
function readSurface(tiff){
  assert.equal(tiff.readUInt32LE(0),0x2a4949);
  const offset=tiff.readUInt32LE(4),tags=new Map();
  for(let i=0;i<tiff.readUInt16LE(offset);i++){
    const base=offset+2+i*12;
    tags.set(tiff.readUInt16LE(base),tiff.readUInt32LE(base+8));
  }
  const get=id=>tags.get(id);
  assert.deepEqual([256,257,258,259,277,317,322,323,339].map(get),[3600,3600,32,8,1,3,1024,1024,3]);
  assert.equal(tiff.readDoubleLE(get(33922)+24),128);
  assert.equal(tiff.readDoubleLE(get(33922)+32),36);
  assert.equal(tiff.readDoubleLE(get(33550)),1/3600);
  const size=get(322),cache=new Map();
  function block(index){
    if(cache.has(index))return cache.get(index);
    const start=tiff.readUInt32LE(get(324)+4*index);
    const bytes=tiff.readUInt32LE(get(325)+4*index);
    const data=inflateSync(tiff.subarray(start,start+bytes));
    assert.equal(data.length,size*size*4);
    const dem=new Float32Array(size*size);
    const bits=new Uint32Array(dem.buffer);
    // TIFF Predictor 3 stores horizontal byte deltas on four consecutive
    // significance planes. Reset the accumulator at each row, not each plane.
    for(let row=0;row<size;row++){
      const a=row*size*4;
      for(let p=a+1;p<a+size*4;p++)data[p]+=data[p-1];
      for(let j=0;j<size;j++){
        const p=a+j;
        bits[row*size+j]=(data[p]<<24)|(data[p+size]<<16)|(data[p+2*size]<<8)|data[p+3*size];
      }
    }
    cache.set(index,dem);
    return dem;
  }
  function at(col,row){
    const k=Math.floor(col/size)+4*Math.floor(row/size);
    return block(k)[row%size*size+col%size];
  }
  return (x,z)=>{
    // The first pixel is the point at exactly E128 N36 (not an area corner).
    const u=(128.5955-128+x/90310)*3600,v=(36-35.8689+z/110960)*3600;
    const i=Math.floor(u),j=Math.floor(v),du=u-i,dv=v-j;
    const h=(at(i,j)*(1-du)+at(i+1,j)*du)*(1-dv)+(at(i,j+1)*(1-du)+at(i+1,j+1)*du)*dv;
    assert.ok(h>=0&&h<1500,"Unexpected GLO-30 sample at "+x+","+z);
    return h;
  };
}

const tiff=await load(),sample=readSurface(tiff);
const hash=createHash("sha256").update(tiff).digest("hex");
if(process.argv.includes("--boulevard")){
  // The city-wide low envelope includes waterways and sunken courtyards.
  // Follow the two road centrelines instead and reject tall roadside clutter.
  const {roadLines}=await import("../public/daegu-geography.js");
  const {westRoads}=await import("../public/daegu-west-geometry.js");
  const ways=[...roadLines,...westRoads].filter(r=>r.kind==="street"&&r.name==="달구벌대로");
  const centre=x=>{
    const cross=[];
    for(const {points} of ways)for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      if((a.x<=x)!==(b.x<=x))cross.push(a.z+(b.z-a.z)*(x-a.x)/(b.x-a.x));
    }
    assert.equal(cross.length,2,"Missing carriageway at "+x);
    return (cross[0]+cross[1])/2;
  };
  const start=-11040,step=20,profile=[];
  for(let x=start;x<=-2640;x+=step){
    const samples=[];
    for(let u=x-40;u<=x+40;u+=10){
      const z=centre(u);
      for(let j=-18;j<=18;j+=9)samples.push(sample(u,z+j));
    }
    profile.push(Math.round(centre(x)*10),Math.round(samples.sort((a,b)=>a-b)[9]*100));
  }
  const data=[
    "// Rebuild with node scripts/build-daegu-terrain.mjs N35E128.tif --boulevard",
    "// DalguBeol-daero OSM centre z (dm), Copernicus GLO-30 road elevation (cm).",
    "// Same attributions as daegu-geography.js and daegu-west-elevations.js.",
    "// Original tile SHA-256 "+hash,
    "export const start="+start+",step="+step+",survey=["+profile.join(",")+"];",""
  ];
  await writeFile(new URL("../public/daegu-boulevard-survey.js",import.meta.url),data.join("\n"));
  console.log(profile.length/2,"boulevard cross sections");
  process.exit(0);
}
// --west stores only the additional Seongseo / Gangjeong reach. Both
// sheets include the same source column at x=-6000 for a seamless join.
const extension=process.argv.includes("--west");
const step=30,west=extension?-13200:-6000,north=extension?-450:-3000,width=extension?241:401,pad=12,size=width+2*pad;
const grid=fn=>Float32Array.from({length:size*size},(_,k)=>fn(k%size,Math.floor(k/size),k));
const raw=grid((i,j)=>sample(west+(i-pad)*step,north+(j-pad)*step));
// This is a surface model, so urban blocks include trees, bridges and roofs.
// Use a local lower envelope on flat terrain. Transition to a weak median on
// hills with sustained relief to avoid trimming the ridges of Apsan and Duryu.
// Keep 12 samples of source beyond the exported area to avoid edge artifacts.
function percentile(a,r,frac){
  const span=2*r+1,buf=new Float32Array(span*span),rank=Math.round((buf.length-1)*frac);
  return grid((x,z,k)=>{
    if(x<r||z<r||x>=size-r||z>=size-r)return a[k];
    for(let dz=-r,p=0;dz<=r;dz++){
      const first=k+dz*size-r;
      for(let i=first;i<first+span;i++)buf[p++]=a[i];
    }
    return buf.sort()[rank];
  });
}
function soften(a){
  for(const d of [1,size]){
    const src=a;
    a=grid((x,z,k)=>x>=2&&z>=2&&x<size-2&&z<size-2?
      (src[k-2*d]+4*src[k-d]+6*src[k]+4*src[k+d]+src[k+2*d])/16:src[k]);
  }
  return a;
}
const low=soften(soften(percentile(raw,4,.08))),med=percentile(raw,1,.5);
const blurred=soften(soften(med));
const roughness=soften(grid((x,z,k)=>{
  const slope=Math.hypot(blurred[k+3]-blurred[k-3],blurred[k+3*size]-blurred[k-3*size])/180;
  const t=Math.min(1,Math.max(0,(slope-.04)/.14));
  return t*t*(3-2*t);
}));
const terrain=grid((x,z,k)=>{
  const m=roughness[k];
  const ridge=.68*med[k]+.19*raw[k]+.13*blurred[k];
  return (1-m)*low[k]+m*ridge;
});

// Zigzag deltas relative to the preceding row and column compress well, even
// on nearly linear slopes. A unit is an eighth of a metre, not survey accuracy.
const heights=new Int16Array(width*width),bytes=[];
for(let j=0;j<width;j++)for(let i=0;i<width;i++){
  const k=j*width+i,h=terrain[(j+pad)*size+i+pad];
  assert.ok(h>0&&h<1500);
  heights[k]=Math.round(h*8);
  const pred=(i?heights[k-1]:0)+(j?heights[k-width]:0)-(i&&j?heights[k-width-1]:0);
  const d=heights[k]-pred;
  let v=d>=0?2*d:-2*d-1;
  while(v>=128){bytes.push((v&127)|128);v>>=7;}
  bytes.push(v);
}
const base64=Buffer.from(bytes).toString("base64");
const code=[
  "// Processed Daegu elevation grid. Rebuild with scripts/build-daegu-terrain.mjs",
  "// Source "+url,
  "// Original tile SHA-256 "+hash,
  "export const terrainCredit="+JSON.stringify(credit)+";",
  "export const terrainLicense="+JSON.stringify(licence)+";",
  "export const width="+width+",step="+step+",west="+west+",north="+north+";",
  'export const packed="'+base64+'";',""
].join("\n");
await writeFile(new URL(extension?"../public/daegu-west-elevations.js":"../public/daegu-elevations.js",import.meta.url),code);
console.log("Built",width*width,"samples from Copernicus N35 E128 in",Buffer.byteLength(code),"bytes.");
