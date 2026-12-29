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
const ids=[130361750,963696985,963696983,554377652,-393705075,-393705069,-574900176,-574900177,-577327577,-577327578,-428912261,-917307595,-372542509,
 -917307593,-1235318255,-917307598,-917307597,-577587932,-577587933,-577587934,-577587935,-1235318726,-37400264,
 428912258,428912272,822105024,822105023,825849026,823347601,176950576,176950568,471338004,471338005,471338006,825845203,825845202,
 66832076,826332105,176947608,1186456316,1087527697,825845185,917307599,563896869,563896868,825845163,825845161,825845170,
 672434920,672434919,176948975,176948980,917307636,917307635,825746794];
const south=readSurface(await readFile(t35),36),north=readSurface(await readFile(t36),37);
const samples=[];
for(const id of ids){
 const way=data.find(w=>w[0]===Math.abs(id))[4];if(id<0)way.reverse();
 for(const [lon,lat] of way){
  const x=(lon-128.5955)*90310,z=(35.8689-lat)*110960;
  if(z> -2990)continue;
  const p=samples.at(-1),d=p?Math.hypot(p.x-x,p.z-z):0;if(p&&d<.9)continue;
  const h=(lat<36?south:north)(x,z);
  samples.push({x,z,s:(p?.s??0)+d,h});
 }
}
// Match the clipped city road and round the two tight junctions in metres.
samples.push({x:4083.76,z:-2990,h:32.5});
for(let i=0;i<samples.length;i++){
 const p=samples[i],q=samples[i-1];p.s=q?q.s+Math.hypot(p.x-q.x,p.z-q.z):0;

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
// Sample by distance rather than vertex density, especially along straights.
const survey=[samples[0]];
for(let i=1;i<samples.length;i++){
 const p=samples[i],q=samples[i-1],n=Math.ceil((p.s-q.s)/12);
 for(let j=1;j<=n;j++){
   const t=j/n,x=q.x+(p.x-q.x)*t,z=q.z+(p.z-q.z)*t;
   survey.push({x,z,s:q.s+(p.s-q.s)*t,h:(z< -14546?north:south)(x,z)});
 }
}
let pts=smooth(survey,59);
const nearest=(x,z)=>pts.reduce((a,p)=>Math.hypot(x-a.x,z-a.z)<Math.hypot(x-p.x,z-p.z)?a:p);
// DSM describes the hill above Gongsan Tunnel. Continue the portal grades underground.
const east=nearest(5862,-9870),west=nearest(5364,-9778);
console.log("portal",east,west);
for(const p of pts)if(p.s>=east.s&&p.s<=west.s)p.h=east.h+(west.h-east.h)*(p.s-east.s)/(west.s-east.s);
for(const list of [pts,[...pts].reverse()]){
 for(let i=1;i<list.length;i++){
  const p=list[i],q=list[i-1],gap=Math.abs(q.s-p.s)*.115;
  p.h=Math.max(q.h-gap,Math.min(q.h+gap,p.h));
 }
}
pts=smooth(pts,19);
for(const key of ['x','z','h','s'])console.log(key,Math.min(...pts.map(p=>p[key])),Math.max(...pts.map(p=>p[key])));
console.log("gaps",pts.filter((p,i)=>i&&p.s-pts[i-1].s>100).length,pts.length);
const end=pts.at(-1),bias=32.55-end.h;
// Round sharp centreline joins and lane offsets before offsetting the edges.
const line=pts.map((p,i)=>{
 if(p.s>12030&&end.s-p.s>55){
  let x=0,z=0,w=0;
  const sigma=9+10*Math.exp(-(((p.s-13250)/85)**2))+(p.s>16600?4:0);
  for(let j=Math.max(0,i-16);j<Math.min(i+17,pts.length);j++){
   const q=pts[j],d=(pts[j+1]?.s??q.s)-(pts[j-1]?.s??q.s),k=d*Math.exp(-.5*((q.s-p.s)/sigma)**2);
   x+=q.x*k;z+=q.z*k;w+=k;
  }
  p={...p,x:x/w,z:z/w};
 }
 const t=Math.max(0,1-(end.s-p.s)/420);
 const h=p.h-46.4583+bias*t*t*(3-2*t);
 return [+p.x.toFixed(2),+p.z.toFixed(2),+h.toFixed(3)];
});
console.log(line.at(-1),bias);
const code="// Palgongsan-ro. © OpenStreetMap contributors (ODbL), Copernicus GLO-30. See daegu-terrain.js for credits.\n// Daegu datum, city and mountain in the same frame. [east, south, smoothed elevation in metres]\nexport const mountainLine="+JSON.stringify(line)+";\n";
await writeFile(new URL("../public/palgong-line.js",import.meta.url),code);
