import * as T from "three";
import {jetWater,jetTube,tickWater} from "./water-shader.js";
import {SIZE,surfaceAt} from "./daegu-art-grid.js";
import {lakeSurface} from "./daegu-grade.js";
const black=0x263b43,slate=0x77817e,verdigris=0x668f89;

function rail(k,a,b,lakeside=false){
  const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/2.52));
  let prev=null;
  for(let i=0;i<=n;i++){
    const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n,y=surfaceAt(x,z);
    if(i<n){
      k.close.column(x,y+.477,z,.086,.994,.086,lakeside?verdigris:black);
      if(lakeside)k.close.column(x,y+.98,z,.123,.083,.123,verdigris);
    }
    if(prev){
      const bars=lakeside?[[.116,.026,verdigris],[.384,.022,verdigris],[.65,.022,verdigris],[.92,.034,verdigris]]:
        [[.043,.066,slate],[.43,.019,black],[.93,.058,black]];
      for(const [h,r,c] of bars){
        k.close.beam({...prev,y:prev.y+h},{x,z,y:y+h},r,c);
      }
    }
    prev={x,y,z};
  }
}

export function shores(k,tile,dock){
  for(const {a,b,dx,dz,len,width} of tile.bridges){
    for(const s of [-1,1]){
      const x=s*dz/len*(width*.5-.119),z=-s*dx/len*(width*.5-.119);
      rail(k,{x:a.x+x,z:a.z+z},{x:b.x+x,z:b.z+z});
    }
  }
  for(const p of tile.parks){
    if(p.kind!=="lake")continue;
    const pts=p.points;
    for(let i=0;i<pts.length;i++){
      const a=pts[i],b=pts[(i+1)%pts.length],dx=b.x-a.x,dz=b.z-a.z;
      const len=Math.hypot(dx,dz);
      if(len<.4)continue;
      const n=Math.ceil(len/9);
      for(let j=0;j<n;j++){
        const x=a.x+dx*(j+.5)/n,z=a.z+dz*(j+.5)/n;
        if(Math.abs(tile.x-x)>SIZE*.5||Math.abs(tile.z-z)>SIZE*.5)continue;
        if(Math.hypot(x-dock.x,z-dock.z)<7.3)continue;
        const s=p.has?.(x+dz/len,z-dx/len)?-1:1;
        const u=x+s*.28*dz/len,v=z-s*.28*dx/len;
        rail(k,{x:u-.5*dx/n,z:v-.5*dz/n},{x:u+.5*dx/n,z:v+.5*dz/n},true);
        if(j===0&&i%3===0&&z>dock.z+30){
          const f=k.frame(u,v);
          f.pole(0,.641,0,.064,1.269,black);
          f.lamp(0,1.314,0,.188,.153,.188,0xffd89b);
        }
      }
    }
  }
}

// Oscillating banks of arcing jets share one tube and one dynamic instance buffer.
function fountain(root,p,material){
  const count=36;
  const tube=jetTube(T,(t,v)=>v.set(0,16*t*(1-t),3*t),{from:.095,to:.174,segments:20,sides:5});
  const fan=new T.InstancedMesh(tube,material,count),q=new T.Object3D();
  fan.position.set(p.x,lakeSurface+.006,p.z+7);
  fan.boundingSphere=new T.Sphere(new T.Vector3(0,6,0),32);
  fan.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.add(fan);
  return (t,eye,quality)=>{
    const d=(eye.x-p.x)**2+(eye.z-p.z)**2;
    fan.visible=d<(quality==="low"?276:544)**2;
    if(!fan.visible)return;
    for(let i=0;i<count;i++){
      const inner=i>=24,a=2*Math.PI*i/(inner?12:24),r=inner?3:14;
      const h=inner?12+7*Math.cos(t*1.27):6.2+3.4*Math.sin(t*1.31+3*a);
      q.position.set(Math.sin(a)*r,0,Math.cos(a)*r*.57);
      q.rotation.y=a+(inner?.13*Math.sin(t):.32*Math.cos(t*.8));
      q.scale.set(1,h/4,(inner?1.55:3.75)/3);
      q.updateMatrix();fan.setMatrixAt(i,q.matrix);
    }
    fan.instanceMatrix.needsUpdate=true;
  };
}

export function waterside(root,{parks}){
  const jets=jetWater(T),materials=[jets];
  const animate=parks.filter(p=>p.kind==="lake").map(p=>fountain(root,p,jets));
  return (seconds,night,camera,quality)=>{
    tickWater(materials,seconds,night);
    for(const fn of animate)fn(seconds,camera.position,quality);
  };
}
