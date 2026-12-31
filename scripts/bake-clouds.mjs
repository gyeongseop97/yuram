// Bake the two cloud layers once, never during a frame or on the player's CPU.
// R = optical cover, G = light reaching the bank, B = broken high cloud.
// Longitude is periodic at every octave. Run with node scripts/bake-clouds.mjs.
import {crc32,deflateSync} from "node:zlib";
import {writeFileSync} from "node:fs";
const w=2048,h=256,stride=w*3+1;
let seed=57613;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const sat=v=>Math.min(1,Math.max(0,v)),lerp=(a,b,t)=>a+(b-a)*t;
function smooth(t){t=sat(t);return t*t*(3-2*t);}
function lattice(n){
  const grid=Float32Array.from({length:n*256},rand);
  return (x,y)=>{
    const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);
    const l=i&(n-1),r=(i+1)&(n-1),a=(j&255)*n,b=((j+1)&255)*n;
    return lerp(lerp(grid[a+l],grid[a+r],u),lerp(grid[b+l],grid[b+r],u),v)-.5;
  };
}
const grids=[8,16,32,64,128,256,512,1024].map(lattice);
function skyNoise(x,y,start,end){
  let sum=0,a=1;
  for(let i=start;i<=end;i++){
    const f=(8<<i)/w;
    sum+=grids[i](x*f+13,y*f+37)*a;a*=.54;
  }
  return sum;
}
const banks=[];
for(const [count,base,band,span,rise] of [[18,15,16,85,14],[10,36,37,148,32],[5,91,38,175,28]]){
  for(let b=0;b<count;b++){
    const x=(b+rand()*.95)*w/count,y=base+rand()*band,wide=span*(.53+rand()*.62);
    const high=rise*(.42+rand()*.83),peak=.27+rand()*.46;
    for(let i=0;i<13;i++){
      const t=(i+rand())/13,amp=1-Math.abs(t-peak)/(t<peak?peak:1-peak);
      const r=high*(.12+.88*amp)*(.58+.42*rand());
      banks.push([x+wide*(t-.5),y+.85*r,wide*(.048+.071*rand())+.36*r,r]);
    }
  }
}
const field=new Float32Array(w*h);
for(const [cx,cy,rx,ry] of banks){
  for(let y=Math.max(0,Math.floor(cy-1.7*ry));y<=Math.min(h-1,cy+1.7*ry);y++){
    const dy=(y-cy)/ry;
    for(let x=Math.floor(cx-1.7*rx);x<=cx+1.7*rx;x++){
      const dx=(x-cx)/rx,k=y*w+(x&(w-1));
      const z=1-(dx*dx+dy*dy)*.57;
      if(z>field[k])field[k]=z;
    }
  }
}
const body=new Float32Array(w*h),veil=new Float32Array(w*h);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x;
  const u=x+Math.round(14*skyNoise(x,y,2,6)),v=y+Math.round(6*skyNoise(x+120,y,3,7));
  const volume=field[Math.max(0,Math.min(h-1,v))*w+(u&(w-1))];
  const grain=skyNoise(x,y,4,7);
  body[i]=sat((volume-.34)*1.51+grain*.61*sat(volume*4));
  const curl=skyNoise(x,y,1,5);
  veil[i]=sat(.38+skyNoise(x+3*y,4*y+curl*31,1,6)*.95+curl*.37+grain*.12)*smooth((245-y)/71);
}
const raw=Buffer.alloc(h*stride);
for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,density=body[i],p=(h-1-y)*stride+x*3+1;
  let shadow=0;
  for(let s=1;s<=32;s++)shadow+=(body[(y+s)*w+((x+(s>>1))&(w-1))]||0)/(s+6);
  const rim=1-smooth(density/.41);
  const glow=sat(.96-shadow*.49-.16*density+rim*.15+skyNoise(x,y,5,7)*.055);
  raw[p]=Math.round(255*smooth(density/.44));
  raw[p+1]=density>0?Math.round(127*glow)*2:0;
  raw[p+2]=Math.round(63*veil[i])*4;
}
function chunk(type,bytes){
  const head=Buffer.alloc(8),end=Buffer.alloc(4);
  head.writeUInt32BE(bytes.length);head.write(type,4);
  end.writeUInt32BE(crc32(bytes,crc32(head.subarray(4))));
  return Buffer.concat([head,bytes,end]);
}
const ihdr=Buffer.alloc(13);
ihdr.writeUInt32BE(w);ihdr.writeUInt32BE(h,4);ihdr.set([8,2],8);
writeFileSync(new URL("../public/sky-banks.png",import.meta.url),Buffer.concat([
  Buffer.from("89504e470d0a1a0a","hex"),chunk("IHDR",ihdr),chunk("IDAT",deflateSync(raw,{level:9})),chunk("IEND",Buffer.alloc(0))
]));
