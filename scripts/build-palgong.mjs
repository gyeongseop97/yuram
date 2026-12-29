// node scripts/build-palgong.mjs roads.json N35.tif N36.tif
// roads.json = [OSM way ID, road name, class, lanes, [lon,lat][]][].
// Way chain surveyed west to east. Preserve all bends, smooth DSM tree canopy.
import {readFile,writeFile} from "node:fs/promises";
import {inflateSync} from "node:zlib";
import assert from "node:assert/strict";
function readSurface(tiff,north){
  assert.equal(tiff.readUInt32LE(0),0x2a4949);
  const offset=tiff.readUInt32LE(4),tags=new Map();
  for(let i=0;i<tiff.readUInt16LE(offset);i++){
    const base=offset+2+i*12;
    tags.set(tiff.readUInt16LE(base),tiff.readUInt32LE(base+8));
  }
  const get=id=>tags.get(id);
  assert.deepEqual([256,257,258,259,277,317,322,323,339].map(get),[3600,3600,32,8,1,3,1024,1024,3]);
  assert.equal(tiff.readDoubleLE(get(33922)+24),128);
  assert.equal(tiff.readDoubleLE(get(33922)+32),north);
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
    const u=(128.5955-128+x/90310)*3600,v=Math.min(3598.99999,Math.max(0,(north-35.8689+z/110960)*3600));
    const i=Math.floor(u),j=Math.floor(v),du=u-i,dv=v-j;
    const h=(at(i,j)*(1-du)+at(i+1,j)*du)*(1-dv)+(at(i,j+1)*(1-du)+at(i+1,j+1)*du)*dv;
    assert.ok(h>=0&&h<1500,"Unexpected GLO-30 sample at "+x+","+z);
    return h;
  };
}


const [, ,roads,t35,t36]=process.argv;
const data=JSON.parse(await readFile(roads,"utf8"));
const ids=[130361750,963696985,963696983,554377652,-393705075,-393705069,-574900176,-574900177,-577327577,-577327578,-428912261,-917307595,-372542509];
const south=readSurface(await readFile(t35),36),north=readSurface(await readFile(t36),37);
const samples=[];
for(const id of ids){
 const way=data.find(w=>w[0]===Math.abs(id))[4];if(id<0)way.reverse();
 for(const [lon,lat] of way){
  const x=(lon-128.5955)*90310,z=(35.8689-lat)*110960;
  const p=samples.at(-1),d=p?Math.hypot(p.x-x,p.z-z):0;if(p&&d<.9)continue;
  const h=(lat<36?south:north)(x,z);
  samples.push({x,z,s:(p?.s??0)+d,h});
 }
}
function smooth(list,radius){
 return list.map(p=>{
  let sum=0,weight=0;
  for(const q of list){
   if(Math.abs(p.s-q.s)>radius*3)continue;
   const w=Math.exp(-.5*((p.s-q.s)/radius)**2);sum+=w*q.h;weight+=w;
  }
  return {...p,h:sum/weight};
 });
}
let pts=smooth(samples,46);
for(const list of [pts,[...pts].reverse()]){
 for(let i=1;i<list.length;i++){
  const p=list[i],q=list[i-1],gap=Math.abs(q.s-p.s)*.115;
  p.h=Math.max(q.h-gap,Math.min(q.h+gap,p.h));
 }
}
pts=smooth(pts,19);
for(const key of ['x','z','h','s'])console.log(key,Math.min(...pts.map(p=>p[key])),Math.max(...pts.map(p=>p[key])));
console.log("gaps",pts.filter((p,i)=>i&&p.s-pts[i-1].s>100).length,pts.length);
let line=pts.map(p=>[p.x-11100,p.z+9595,p.h].map(v=>+v.toFixed(2)));
const code="// Palgongsan-ro. © OpenStreetMap contributors (ODbL), Copernicus GLO-30. See daegu-terrain.js for credits.\n// Local mountain district, translation only. [east, south, smoothed elevation in metres]\nexport const mountainLine="+JSON.stringify(line)+";\n";
await writeFile(new URL("../public/palgong-line.js",import.meta.url),code);
