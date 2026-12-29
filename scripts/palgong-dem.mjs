import {inflateSync} from "node:zlib";
import assert from "node:assert/strict";
export function readSurface(tiff,north){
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