import * as T from "three";

const budgets={
  low:{pairs:25,rate:23,range:32,step:.95},
  medium:{pairs:51,rate:35,range:48,step:.68},
  high:{pairs:92,rate:53,range:72,step:.48}
};
const limit=n=>Math.max(0,Math.min(1,n));
const smooth=t=>t*t*(3-2*t);
const blend=(a,b,t)=>a+(b-a)*t;

// One small, soft-edged density field. The layers break up the silhouette
// without a per-pixel noise shader or a separate texture for each puff.
function cloudTexture(random){
  const side=64,data=new Uint8Array(side*side*4).fill(255);
  const samples=Float32Array.from({length:side*side},random);
  function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y),a=smooth(x-i),b=smooth(y-j),k=i+j*side;
    return blend(blend(samples[k],samples[k+1],a),blend(samples[k+side],samples[k+side+1],a),b);
  }
  for(let i=0;i<side*side;i++){
    const x=(i%side+.5)/side,y=(Math.floor(i/side)+.5)/side;
    const edge=limit(1-4*((x-.5)**2+(y-.5)**2));
    const mist=.48*noise(x*5,y*5)+.31*noise(x*11,y*11)+.15*noise(x*25,y*25)+.06*noise(x*52,y*52);
    data[i*4+3]=Math.round(255*limit(edge*edge*(1.84*mist+.13)));
  }
  const map=new T.DataTexture(data,side,side);
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;map.needsUpdate=true;
  return map;
}

// One draw for the entire street. The quad centres stay in city space even
// as the vehicle yaws, is returned to the lot, or the player switches view.
function batch(parent,random){
  const max=budgets.high.pairs*2,geometry=new T.BufferGeometry();
  const points=new T.BufferAttribute(new Float32Array(max*12),3).setUsage(T.DynamicDrawUsage);
  const tint=new T.BufferAttribute(new Uint8Array(max*16).fill(255),4,true).setUsage(T.DynamicDrawUsage);
  const uv=[],indices=[];
  for(let i=0;i<max;i++){
    const j=i*4;
    uv.push(0,0,1,0,1,1,0,1);indices.push(j,j+1,j+2,j,j+2,j+3);
  }
  geometry.setIndex(indices);
  geometry.setAttribute("position",points);
  geometry.setAttribute("color",tint);
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  const material=new T.MeshBasicMaterial({map:cloudTexture(random),transparent:true,depthWrite:false,
    vertexColors:true,toneMapped:false});
  const mesh=new T.Mesh(geometry,material);
  mesh.name="daegu-tyre-smoke";mesh.frustumCulled=false;
  parent.add(mesh);
  return {mesh,points,tint};
}

export function tyreSmoke(parent){
  const reduced=globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  const phone=globalThis.matchMedia?.("(pointer:coarse)")?.matches;
  const traces=new WeakMap(),pool=[];
  const centre=new T.Vector3(),axis=new T.Vector3(),horizontal=new T.Vector3(),vertical=new T.Vector3();
  let seed=78557,view,budget,previous,time,dt,eye,cursor=0,enabled,alive=false;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  function begin(now,camera,quality){
    previous=time;time=now;dt=(time-previous)*.001;eye=camera.position;
    budget=quality==="low"?budgets.low:phone||quality==="medium"?budgets.medium:budgets.high;
    enabled=!reduced?.matches&&Number.isFinite(time);
    if(!enabled||!(dt>=0&&dt<=.55))pool.length=cursor=0;
    if(cursor>=budget.pairs*2)cursor=0;
    if(pool.length>budget.pairs*2)pool.length=budget.pairs*2;
  }

  function emit(car,ride){
    const amount=limit(ride.drift);
    if(!enabled||!(amount>.025))return;
    const {position,quaternion}=car.group;
    const range2=(position.x-eye.x)**2+(position.z-eye.z)**2;
    if(range2>budget.range**2)return;
    // Same axle, track and bank as the displayed wheel contact patches.
    centre.set(0,.075,-car.spec.axle*.5).applyQuaternion(quaternion).add(position);
    axis.set(car.spec.width*.5-.143,0,0).applyQuaternion(quaternion);
    let trace=traces.get(car);
    if(!trace){
      trace={centre:new T.Vector3(),axis:new T.Vector3()};
      traces.set(car,trace);
    }
    const old=trace.centre,other=trace.axis,dx=centre.x-old.x,dz=centre.z-old.z;
    const distance=Math.hypot(dx,dz);
    // Never bridge a dropped packet, cull, respawn or pooled car reuse.
    if(trace.time!==previous||trace.start!==ride.start||!(dt>0&&dt<=.2)||
       distance>dt*70+.55||Math.abs(centre.y-old.y)>1+distance*.45||axis.dot(other)<0){
      trace.fraction=0;
    }else if(distance>.0001){
      const density=(.47+.53*amount)*(1-.61*range2/budget.range**2);
      const units=Math.min(distance/budget.step,dt*budget.rate)*density;
      const total=trace.fraction+units;
      const speed=Math.min(distance/dt,57),turn=Math.max(-1,Math.min(1,(ride.steer||0)*5));
      for(let j=1;j<=total;j++){
        const s=(j-trace.fraction)/units;
        for(let side=-1;side<=1;side+=2){
          const puff=pool[cursor]??(pool[cursor]={});
          cursor=(cursor+1)%(budget.pairs*2);
          puff.at=time-(1-s)*dt*1000;
          puff.x=blend(old.x,centre.x,s)+side*blend(other.x,axis.x,s);
          puff.y=blend(old.y,centre.y,s)+side*blend(other.y,axis.y,s);
          puff.z=blend(old.z,centre.z,s)+side*blend(other.z,axis.z,s);
          // Roll away from the loaded tyre, then drift in the wake.
          const spread=side*(.46+random()*.61)+turn*amount*(.65+speed*.017);
          const follow=.055+.088*random();
          puff.vx=dx/dt*follow+axis.x*spread;
          puff.vz=dz/dt*follow+axis.z*spread;
          puff.rise=.61+random()*.45+amount*.29;
          puff.life=.43+random()*.19+amount*.3;
          puff.size=(.31+speed*.006+random()*.15)*(.81+amount*.31);
          puff.angle=random()*Math.PI*2;puff.roll=(random()-.5)*2.6;
          puff.alpha=amount*(.45+random()*.16)*(.86+side*turn*.14);
          alive=true;
        }
      }
      trace.fraction=total-Math.floor(total);
    }
    old.copy(centre);other.copy(axis);trace.time=time;trace.start=ride.start;
  }

  function draw(camera,night=0){
    if(!alive)return;
    view??=batch(parent,random);
    const {points,tint,mesh}=view;
    horizontal.set(1,0,0).applyQuaternion(camera.quaternion);
    vertical.set(0,1,0).applyQuaternion(camera.quaternion);
    let count=0;
    alive=false;
    for(const puff of pool){
      const age=(time-puff.at)*.001,f=age/puff.life;
      if(f>=1||f<0)continue;
      alive=true;
      const travel=age*(1-.49*f);
      const x=puff.x+puff.vx*travel,z=puff.z+puff.vz*travel,y=puff.y+age*puff.rise;
      const d2=(x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2;
      if(d2>budget.range**2*1.5)continue;
      const radius=puff.size*(1+2.13*f);
      // Fade at the camera to avoid filling a cabin or a following view.
      const near=smooth(limit((d2-.19)/(radius*radius*2+.46)));
      const alpha=puff.alpha*near*smooth(limit(age*31))*(1-smooth(f));
      if(alpha<.008)continue;
      const angle=puff.angle+age*puff.roll,c=Math.cos(angle),s=Math.sin(angle);
      for(let k=0;k<4;k++){
        const a=(k===0||k===3?-1:1)*radius,b=k<2?-radius:radius;
        const u=a*c-b*s,v=(a*s+b*c)*.81;
        const i=count*4+k;
        points.setXYZ(i,x+u*horizontal.x+v*vertical.x,y+u*horizontal.y+v*vertical.y,z+u*horizontal.z+v*vertical.z);
        tint.array[i*4+3]=Math.round(255*alpha);
      }
      count++;
    }
    mesh.visible=count>0;
    mesh.geometry.setDrawRange(0,count*6);
    if(!count)return;
    mesh.material.color.setRGB(.755-night*.49,.788-night*.47,.821-night*.43);
    points.needsUpdate=tint.needsUpdate=true;
  }
  return {begin,emit,draw};
}
