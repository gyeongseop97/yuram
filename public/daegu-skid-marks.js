import * as T from "three";
import {roadHeight} from "./daegu-overpass.js";

// Short-lived ribbons stay in road space. Each quad joins the previous
// contact patch of the same rear wheel, never across different trips.
export function skidMarks(parent){
  const traces=new WeakMap(),segments=[],capacity=384;
  let previous,now,eye,limit,cursor=0,mesh,points,tint,latest=-Infinity,packed=0;
  function create(){
    const geometry=new T.BufferGeometry(),idx=[];
    points=new T.BufferAttribute(new Float32Array(capacity*12),3).setUsage(T.DynamicDrawUsage);
    tint=new T.BufferAttribute(new Uint8Array(capacity*16).fill(255),4,true).setUsage(T.DynamicDrawUsage);
    for(let i=0;i<capacity*4;i+=4)idx.push(i,i+1,i+2,i+2,i+1,i+3);
    geometry.setAttribute("position",points);geometry.setAttribute("color",tint);geometry.setIndex(idx);
    const material=new T.MeshBasicMaterial({color:0x171819,vertexColors:true,transparent:true,
      side:T.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2});
    material.forceSinglePass=true;
    mesh=new T.Mesh(geometry,material);mesh.name="daegu-skid-marks";mesh.frustumCulled=false;
    parent.add(mesh);
  }
  function begin(time,camera,quality,snow=0){
    packed=T.MathUtils.smoothstep(snow,.035,.55);
    previous=now;now=time;eye=camera.position;
    limit=quality==="low"?128:quality==="medium"?240:capacity;
    if(now<previous||now-previous>6000)segments.length=cursor=0;
    if(segments.length>limit)segments.length=limit;
    if(cursor>=limit)cursor=0;
  }
  function emit(car,ride){
    const drift=ride.drift||0;
    if(drift<.09&&!packed)return;
    const {x,z}=car.group.position;
    if((x-eye.x)**2+(z-eye.z)**2>45**2)return;
    const a=car.heading*Math.PI/180,s=Math.sin(a),c=Math.cos(a);
    const {axle,width}=car.spec,dt=(now-previous)*.001;
    let trace=traces.get(car);
    if(!trace){trace={tyres:[{},{}]};traces.set(car,trace);}
    const connected=previous===trace.time&&trace.ride===ride.start&&dt>0&&dt<.2;
    for(let i=0;i<2;i++){
      const last=trace.tyres[i],side=i?1:-1,u=side*(width*.5-.143);
      const px=x-s*axle*.5+c*u,pz=z+c*axle*.5+s*u;
      const py=roadHeight(px,pz,car.ground)+(i?car.contacts.rr:car.contacts.rl)+.018;
      const d=Math.hypot(px-last.x,pz-last.z),radius=.067+.043*drift+.037*packed;
      const alpha=Math.min(.62,packed*.38+drift*(.4+.085*side*Math.sign(ride.steer||0)));
      if(packed&&connected&&d<.105&&Math.abs(last.alpha-alpha)<.07)continue;
      if(connected&&d>.001&&d<dt*75+.32&&Math.abs(py-last.y)<.15+.4*d){
        const q=segments[cursor]??={coords:new Float32Array(12)};
        cursor=(cursor+1)%limit;
        q.time=latest=now;q.from=last.alpha;q.to=alpha;
        for(let j=0;j<2;j++){
          const sign=j?1:-1,k=3*j;
          q.coords[k]=last.x+sign*last.dx;q.coords[k+1]=last.y;q.coords[k+2]=last.z+sign*last.dz;
          q.coords[k+6]=px+sign*c*radius;q.coords[k+7]=py;q.coords[k+8]=pz+sign*s*radius;
        }
      }
      last.x=px;last.y=py;last.z=pz;last.dx=c*radius;last.dz=s*radius;last.alpha=connected?alpha:0;
    }
    trace.time=now;trace.ride=ride.start;
  }
  function draw(){
    const lifetime=5200+packed*9500;
    if(!segments.length||now-latest>=lifetime){if(mesh)mesh.visible=false;return;}
    if(!mesh)create();
    let n=0;
    for(const q of segments){
      const age=now-q.time;
      if(age>=lifetime||age<0)continue;
      const fade=Math.min(1,(lifetime-age)/(lifetime*.6))*255;
      points.array.set(q.coords,n*12);
      for(let j=0;j<4;j++)tint.array[n*16+j*4+3]=(j<2?q.from:q.to)*fade;
      n++;
    }
    mesh.visible=n>0;mesh.geometry.setDrawRange(0,n*6);
    points.needsUpdate=tint.needsUpdate=true;
  }
  return {begin,emit,draw};
}
