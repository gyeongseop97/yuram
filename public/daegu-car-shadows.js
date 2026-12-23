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

// Project sill, belt and roof onto the road, never onto bodywork. The
// convex outline has at most 12 corners. Two rings give a soft fringe.
function roadSun(parent){
  const points=Array.from({length:12},()=>new T.Vector2()),hull=[];
  const compare=(a,b)=>a.x-b.x||a.y-b.y;
  const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  const material=new T.MeshBasicMaterial({color:0x101929,vertexColors:true,transparent:true,
    depthWrite:false,toneMapped:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  material.forceSinglePass=true;
  let mesh,capacity=0,vertices,indices,sun,range;
  function reserve(){
    if(vertices+25<=capacity)return;
    capacity=Math.max(800,capacity*2);
    const g=new T.BufferGeometry();
    for(const [key,size] of [["position",3],["color",4]]){
      const a=new T.BufferAttribute(new Float32Array(capacity*size),size).setUsage(T.DynamicDrawUsage);
      if(mesh)a.array.set(mesh.geometry.attributes[key].array);
      g.setAttribute(key,a);
    }
    g.setIndex(new T.BufferAttribute(new Uint32Array(capacity*5),1).setUsage(T.DynamicDrawUsage));
    if(mesh){
      g.index.array.set(mesh.geometry.index.array);
      mesh.geometry.dispose();mesh.geometry=g;
    }else{
      mesh=new T.Mesh(g,material);mesh.name="daegu-car-sun";
      mesh.frustumCulled=false;mesh.renderOrder=-3;parent.add(mesh);
    }
  }
  function begin(light,strength,limit){
    vertices=indices=0;range=limit;
    sun=light?.y>0&&strength>.02?light:null;
    if(sun)material.opacity=.46*Math.min(1,strength/2.8)*Math.min(1,sun.y/.22);
  }
  function add(p,d2){
    if(!sun||d2>=range*range)return;
    const {x,z,h,heading,spec,roll,xyz}=p;
    const a=heading*Math.PI/180,c=Math.cos(a),s=Math.sin(a),tilt=Math.abs(Math.sin(roll));
    const top=spec.top??spec.seatY+1.08,H=top+(spec.width-top)*tilt;
    const w=(spec.width+(top-spec.width)*tilt)*.5,l=spec.length*.5;
    const shift=spec.top?0:Math.sin(roll)*top*.5;
    // Estimate grade from the contacts already sampled for this frame.
    const du=(xyz[40]-xyz[34])/(spec.top?1.594:2*(w-.143));
    const dv=(xyz[52]-xyz[22])/spec.axle;
    const scale=1/Math.max(.32,sun.y-du*(sun.x*c+sun.z*s)-dv*(sun.x*s-sun.z*c));
    let n=0;
    function slice(y,width,back,front){
      for(let k=0;k<4;k++){
        const u=shift+(k&1?width:-width),v=k&2?front:-back;
        points[n++].set(c*u+s*v-sun.x*y*scale,s*u-c*v-sun.z*y*scale);
      }
    }
    slice(.12,w*.96,l*.93,l*.93);
    slice(H*.55,w,l,l);
    slice(H,w*.83,l*.69,l*.35);
    points.sort(compare);hull.length=0;
    function push(q,min){
      while(hull.length>min&&cross(hull.at(-2),hull.at(-1),q)<=0)hull.pop();
      hull.push(q);
    }
    for(const q of points)push(q,1);
    const lower=hull.length;
    for(let i=10;i>=0;i--)push(points[i],lower);
    hull.pop();
    reserve();
    const g=mesh.geometry,base=vertices,idx=g.index.array;
    const alpha=Math.min(1,(1-Math.sqrt(d2)/range)*5);
    const cx=c*shift-sun.x*H*scale*.5,cz=s*shift-sun.z*H*scale*.5;
    function vertex(u,v,opacity){
      const y=p.near?level(x+u,z+v,h):h+du*(u*c+v*s)+dv*(u*s-v*c);
      g.attributes.position.setXYZ(vertices,x+u,y+.021,z+v);
      g.attributes.color.setXYZW(vertices++,1,1,1,opacity);
    }
    vertex(cx,cz,alpha);
    for(let i=0;i<hull.length;i++){
      const q=hull[i],dx=q.x-cx,dz=q.y-cz;
      vertex(q.x-.06*dx,q.y-.06*dz,alpha);
      vertex(q.x+.07*dx,q.y+.07*dz,0);
      const j=base+1+i*2,k=base+1+((i+1)%hull.length)*2;
      idx[indices++]=base;idx[indices++]=j;idx[indices++]=k;
      idx[indices++]=j;idx[indices++]=j+1;idx[indices++]=k;
      idx[indices++]=k;idx[indices++]=j+1;idx[indices++]=k+1;
    }
  }
  function finish(){
    if(!mesh)return;
    mesh.visible=indices>0;
    mesh.geometry.setDrawRange(0,indices);
    if(indices)for(const attr of [mesh.geometry.index,...Object.values(mesh.geometry.attributes)]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,attr.itemSize===1?indices:vertices*attr.itemSize);
      attr.needsUpdate=true;
    }
  }
  return {begin,add,finish};
}

export function carShadows(parent){
  const projected=roadSun(parent);
  const cache=new WeakMap();
  let capacity=32,count=0,eye,range,detail;
  const material=new T.MeshBasicMaterial({map:footprint(),color:0x080f19,
    transparent:true,depthWrite:false,toneMapped:false,polygonOffset:true,
    polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const mesh=new T.Mesh(batch(capacity),material);
  mesh.name="daegu-car-contact";mesh.visible=false;mesh.frustumCulled=false;
  mesh.renderOrder=-2;
  parent.add(mesh);
  function begin(camera,night=0,quality,sun,intensity=3.05){
    eye=camera.position;count=0;
    detail=quality==="low"?12:quality==="medium"?17:22;
    range=quality==="low"?65:quality==="medium"?95:140;
    material.opacity=.94-.22*night;
    projected.begin(sun,night>=1?0:intensity,range);
  }
  function add(key,x,z,heading,h,spec,roll=0,moving=true){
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
    if(moving)projected.add(p,d2);
    if(count===capacity){
      const old=mesh.geometry;
      mesh.geometry=batch(capacity*=2);
      mesh.geometry.attributes.position.array.set(old.attributes.position.array);
      old.dispose();
    }
    mesh.geometry.attributes.position.array.set(p.xyz,count++*75);
  }
  function finish(){
    projected.finish();
    mesh.visible=count>0;
    mesh.geometry.setDrawRange(0,count*96);
    if(count)mesh.geometry.attributes.position.needsUpdate=true;
  }
  return {begin,add,finish};
}
