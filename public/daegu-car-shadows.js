import * as T from "three";
import {drivingHeight} from "./daegu-car-motion.js";
import {tyreRise} from "./daegu-car-road.js";
import {pavementRevision} from "./daegu-sidewalk.js";

// Contact occlusion does not depend on the time of day, shadow-map quality
// or the interval between sun updates. Keep the soft fringe close to the
// sill so the sun can still cast a single directional shadow beyond it.
const width=64,height=128;
function footprint(){
  const pixels=new Uint8Array(width*height*4).fill(255);
  for(let row=0;row<height;row++)for(let col=0;col<width;col++){
    const u=Math.abs((col+.5)/width-.5)*3.1;
    const v=Math.abs((row+.5)/height-.5)*2.5;
    // Round the corners, with a broader penumbra at the bumpers.
    const x=u-.73,z=(v-.84)*2;
    const d=Math.min(Math.max(x,z),0)+Math.hypot(Math.max(0,x),Math.max(0,z))-.28;
    const a=Math.min(1,Math.max(0,.5-d));
    const tyre=Math.exp(-(((u-.84)*5.3)**2+((v-.60)*9)**2));
    pixels[(row*width+col)*4+3]=Math.round(255*(.66*a*a*(3-2*a)+.39*tyre));
  }
  const map=new T.DataTexture(pixels,width,height);
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
}

// The four inside grid corners correspond to the tyre contacts. Remap
// them to each model's actual track and axle spacing, sharing a single map.
const U=[-1.55,-.84,0,.84,1.55],V=[-1.25,-.6,0,.6,1.25];
function batch(capacity){
  const geometry=new T.BufferGeometry(),uv=[],index=[];
  for(let i=0;i<capacity;i++)for(let j=0;j<5;j++)for(let k=0;k<5;k++){
    uv.push(.5+U[k]/3.1,.5+V[j]/2.5);
    const n=i*25+j*5+k;
    if(j&&k)index.push(n-6,n-5,n,n-6,n,n-1);
  }
  geometry.setIndex(index);
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute("position",new T.BufferAttribute(new Float32Array(capacity*75),3).setUsage(T.DynamicDrawUsage));
  return geometry;
}

function level(x,z,h){
  const y=drivingHeight(x,z,h);
  // At a bridge lip do not stretch the shadow down to the street below.
  if(Math.abs(y-h)>.95)return h;
  const bump=tyreRise(x,z);
  return bump?y+bump+.037:y;
}

export function carShadows(parent){
  const cache=new WeakMap();
  let capacity=32,count=0,eye,range,detail;
  const material=new T.MeshBasicMaterial({map:footprint(),color:0x080f19,
    transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,
    polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const mesh=new T.Mesh(batch(capacity),material);
  mesh.name="daegu-car-contact";mesh.visible=false;mesh.frustumCulled=false;
  mesh.renderOrder=-2;
  parent.add(mesh);
  function begin(camera,night=0,quality){
    eye=camera.position;count=0;
    detail=quality==="low"?12:quality==="medium"?17:22;
    range=quality==="low"?65:quality==="medium"?95:140;
    material.opacity=.94-.22*night;
  }
  function add(key,x,z,heading,h,spec,roll=0){
    const d2=(x-eye.x)**2+(z-eye.z)**2;
    if(d2>range*range)return;
    const near=d2<=detail*detail;
    let p=cache.get(key);
    if(!p){p={xyz:new Float32Array(75)};cache.set(key,p);}
    if(p.x!==x||p.z!==z||p.heading!==heading||p.h!==h||p.roll!==roll||
      p.revision!==pavementRevision||p.near!==near||p.spec!==spec){
      p.x=x;p.z=z;p.heading=heading;p.h=h;p.roll=roll;p.near=near;
      p.spec=spec;p.revision=pavementRevision;
      const theta=heading*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta);
      const tilt=Math.sin(roll),top=spec.top??spec.seatY+1.15;
      const w=(spec.width+(top-spec.width)*Math.abs(tilt))*.5,l=spec.length*.5;
      // Traffic shells pivot about their centres, rental cars about one sill.
      const shift=spec.top?0:tilt*top*.5;
      const track=spec.top ? .797 : w-.143;
      x+=c*shift;z+=s*shift;
      // Distant vehicles use two local slopes instead of 25 probes. A
      // stationary car reuses its vertices until the kerb tiles change.
      const across=near?0:(level(x+c*w,z+s*w,h)-level(x-c*w,z-s*w,h))/(2*w);
      const along=near?0:(level(x+s*l,z-c*l,h)-level(x-s*l,z+c*l,h))/(2*l);
      let n=0;
      for(let j=0;j<5;j++){
        const v=j===1?-spec.axle*.5:j===3?spec.axle*.5:V[j]*l;
        for(let k=0;k<5;k++){
          const u=k===1?-track:k===3?track:U[k]*w;
          const a=x+c*u+s*v,b=z+s*u-c*v;
          const y=near?level(a,b,h):h+across*u+along*v;
          p.xyz[n++]=a;p.xyz[n++]=y+.026;p.xyz[n++]=b;
        }
      }
    }
    if(count===capacity){
      const old=mesh.geometry;
      mesh.geometry=batch(capacity*=2);
      mesh.geometry.attributes.position.array.set(old.attributes.position.array);
      old.dispose();
    }
    mesh.geometry.attributes.position.array.set(p.xyz,count++*75);
  }
  function finish(){
    mesh.visible=count>0;
    mesh.geometry.setDrawRange(0,count*96);
    if(count)mesh.geometry.attributes.position.needsUpdate=true;
  }
  return {begin,add,finish};
}
