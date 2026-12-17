import {daeguOrigin} from "./region-coordinates.js";
import {lake,rookery} from "./daegu-water.js";

// A moving window of lake cells, anchored to the shoreline rather than the
// deck. The wind, foam and changing reflections share the actual pond shader.
// References for height propagation and slope reconstruction (original solver):
// https://github.com/mrdoob/three.js/blob/dev/examples/webgl_gpgpu_water.html
// https://github.com/evanw/webgl-water/blob/master/water.js
const levels={low:[128,.26],medium:[192,.21],high:[256,.18]};
const hz=30,step=1/hz,rad=Math.PI/180;
const limit=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));

function waterMask(x,z){
  return lake.has(x,z)&&((x-rookery.x)/rookery.rx)**2+((z-rookery.z)/rookery.rz)**2>1;
}

export function wakeField(quality){
  const [n,cell]=levels[quality]??levels.high;
  const size=n*n,span=n*cell;
  const foam=new Float32Array(size),wet=new Uint8Array(size);
  let h=new Float32Array(size),prev=new Float32Array(size);
  const pixels=new Uint8ClampedArray(size*4);
  const field={n,span,cell,data:new Uint8Array(pixels.buffer),center,disturb,advance,pack};
  let i0,j0;
  // World-locked 4-cell blocks amortise polygon tests and avoid material
  // motion when the camera pans. Keep the old waves after a turn or a stop.
  function center(x,z){
    const left=Math.round(x/(cell*8))*8-n/2,top=Math.round(z/(cell*8))*8-n/2;
    if(i0===left&&j0===top)return;
    const dx=i0==null?n:left-i0,dz=j0==null?n:top-j0;
    i0=left;j0=top;
    field.x=(left+n/2)*cell;field.z=(top+n/2)*cell;
    const clear=Math.abs(dx)>=n||Math.abs(dz)>=n;
    for(const a of [h,prev,foam,wet]){
      if(clear){a.fill(0);continue;}
      if(dz>0){a.copyWithin(0,dz*n);a.fill(0,(n-dz)*n);}
      if(dz<0){a.copyWithin(-dz*n,0,(n+dz)*n);a.fill(0,0,-dz*n);}
      if(dx)for(let row=0;row<size;row+=n){
        if(dx>0){a.copyWithin(row,row+dx,row+n);a.fill(0,row+n-dx,row+n);}
        else {a.copyWithin(row-dx,row,row+n+dx);a.fill(0,row,row-dx);}
      }
    }
    for(let j=0;j<n;j+=4)for(let i=0;i<n;i+=4){
      if(!clear&&j+dz>=0&&j+dz<n&&i+dx>=0&&i+dx<n)continue;
      const value=waterMask((left+i+2)*cell,(top+j+2)*cell)?1:0;
      for(let k=0;k<4;k++)wet.fill(value,(j+k)*n+i,(j+k)*n+i+4);
    }
    // Do not feed old edge samples back into the solver after scrolling.
    for(const a of [h,prev,foam]){
      a.fill(0,0,n);a.fill(0,size-n);
      for(let k=n;k<size;k+=n){a[k]=0;a[k-1]=0;}
    }
  }
  function press(x,z,radius,amplitude,froth){
    const u=x/cell-i0-.5,v=z/cell-j0-.5,r=radius/cell;
    const l=Math.max(1,Math.ceil(u-r)),right=Math.min(n-2,u+r);
    const b=Math.max(1,Math.ceil(v-r)),end=Math.min(n-2,v+r);
    for(let j=b;j<=end;j++)for(let i=l;i<=right;i++){
      const k=j*n+i,d=((u-i)**2+(v-j)**2)/(r*r);
      if(d>=1||!wet[k])continue;
      // The bow pushes out a ring, balancing its depression in the middle.
      const shape=(1-d)**3;
      prev[k]-=shape*(1-5*d)*amplitude;
      foam[k]=Math.max(foam[k],froth*shape);
    }
  }
  function disturb(x,z,yaw,speed,spin,seconds){
    const fx=Math.sin(yaw),fz=-Math.cos(yaw),dir=speed<0?-1:1;
    for(const side of [-1,1]){
      // The two pontoons travel different distances during a turn. Their
      // outward waves propagate separately, even while pivoting in place.
      const v=Math.hypot(speed-.72*side*spin,.91*spin);
      const u=limit(v/5,0,1.15);
      const px=x-.72*side*fz,pz=z+.72*side*fx;
      press(px+dir*.91*fx,pz+dir*.91*fz,.78,.034*u,.66*u);
      press(px-dir*1.11*fx,pz-dir*1.11*fz,.74,-.021*u,.85*u);
    }
    const pedal=.84+.16*Math.sin(seconds*14);
    const wash=limit(Math.abs(speed)/5,0,1)*pedal;
    press(x-dir*1.26*fx,z-dir*1.26*fz,.95,.021*wash,1.05*wash);
  }
  // Damped wave equation. Fixed dt keeps c*dt/cell comfortably below the
  // stability bound, even when the game pauses or drops frames.
  const courant2=(1.92*step/cell)**2;
  function advance(){
    for(let j=1;j<n-1;j++){
      const end=(j+1)*n-1;
      for(let i=j*n+1;i<end;i++){
        if(!wet[i])continue;
        const level=h[i];
        const lap=h[i-1]+h[i+1]+h[i-n]+h[i+n]-4*level;
        const next=level+.958*(level-prev[i])+courant2*lap;
        prev[i]=Math.min(.14,Math.max(-.14,next));
        foam[i]*=.966;
      }
    }
    const old=h;h=prev;prev=old;
  }
  function pack(){
    const scale=127/cell;
    for(let i=n+1;i<size-n-1;i++){
      const k=i*4;
      pixels[k]=128+(h[i+1]-h[i-1])*scale*wet[i];
      pixels[k+1]=128+(h[i+n]-h[i-n])*scale*wet[i];
      pixels[k+2]=h[i]*2200;
      pixels[k+3]=foam[i]*255;
    }
  }
  return field;
}

export function lakeWake(T,material){
  const {wakeMap,wakeFrame}=material.uniforms;
  const boats=new Map();
  let field,texture,mode,elapsed=0,last,activeUntil=0;
  function release(){
    texture?.dispose();texture=field=null;
    wakeMap.value=null;wakeFrame.value.z=0;
    boats.clear();activeUntil=0;
  }
  function track(person){
    if(person?.daeguRide?.kind!=="boat")return;
    const x=person.x-daeguOrigin.x,z=person.y-daeguOrigin.y;
    const id=person.id,heading=person.heading;
    let b=boats.get(id);
    if(!b||b.start!==person.daeguRide.start||(x-b.x)**2+(z-b.z)**2>9){
      b={start:person.daeguRide.start,x,z,heading};boats.set(id,b);
    }
    b.person=person;
    b.dx=x-b.x;b.dz=z-b.z;
    b.turn=((heading-b.heading+540)%360-180)*rad;
    if(Math.abs(b.dx)+Math.abs(b.dz)+Math.abs(b.turn)>.001)activeUntil=last+5;
  }
  return (state,eye,quality)=>{
    const time=state.clock*.001;
    if(!Number.isFinite(time))return;
    if(Math.abs(eye.x-lake.x)>lake.w/2+90||Math.abs(eye.z-lake.z)>lake.d/2+90){
      if(field||boats.size)release();
      last=time;return;
    }
    if(last==null||time-last>1.5||time<last||mode!==quality){
      release();last=time;elapsed=step;mode=quality;
    }
    elapsed+=Math.min(.166,time-last);last=time;
    const count=Math.floor(elapsed*hz+1e-6);
    if(!count)return;
    elapsed-=count*step;
    track(state.me);
    for(const peer of state.peers)track(peer);
    let closest=70**2,anchor;
    for(const [id,b] of boats){
      if(!b.person){boats.delete(id);continue;}
      const r=(b.x-eye.x)**2+(b.z-eye.z)**2;
      if(r<closest){closest=r;anchor=b;}
    }
    if(anchor&&time<activeUntil){
      if(!field){
        field=wakeField(quality);
        texture=new T.DataTexture(field.data,field.n,field.n);
        texture.magFilter=texture.minFilter=T.LinearFilter;
        wakeMap.value=texture;
      }
      field.center(anchor.x+anchor.dx,anchor.z+anchor.dz);
    }else if(time>activeUntil||closest>70**2&&boats.size){
      if(field)release();
    }
    if(field){
      for(let s=1;s<=count;s++){
        const t=s/count;
        for(const b of boats.values()){
          const yaw=b.heading*rad+b.turn*t;
          const speed=(Math.sin(yaw)*b.dx-Math.cos(yaw)*b.dz)/(count*step);
          field.disturb(b.x+b.dx*t,b.z+b.dz*t,yaw,speed,b.turn/(count*step),time+(s-count)*step);
        }
        field.advance();
      }
      field.pack();
      texture.needsUpdate=true;
      wakeFrame.value.set(field.x,field.z,1/field.span);
    }
    for(const b of boats.values()){
      b.x+=b.dx;b.z+=b.dz;b.heading=b.person.heading;b.person=null;
    }
  };
}
