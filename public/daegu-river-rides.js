import * as T from "three";
import {parts} from "./travel-parts.js";
import {localDaegu} from "./region-coordinates.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {riverHire,rentalFleet as riverFleet,isRiverRide,hill} from "./daegu-river.js";
import {drivingHeight} from "./daegu-car-motion.js";
import {motors,buildMotor,steerMotor} from "./daegu-river-motors.js";

function assemble(kind,material){
  const b=parts(T),block=new T.BoxGeometry(),tire=new T.TorusGeometry(.88,.12,7,28),plate=new T.CylinderGeometry(1,1,1,22);
  const box=(c,x,y,z,w,h,d)=>b.add(block,c,x,y,z,w,h,d);
  const rod=(c,r,...v)=>b.tube(c,r,v,Math.max(2,v.length*2),6);
  const dark=0x283746,ivory=0xfff4db,teal=0x17b5ae,brass=0xe5a442;
  function wheel(x,z,r){
    b.add(tire,0x192332,x,r,z,r,r,r,0,Math.PI/2);
    b.add(plate,0xb6c5cd,x,r,z,r*.22,.16,r*.22,0,0,Math.PI/2);
    if(kind==="cart")b.add(plate,steel,x,r,z,r*.77,.144,r*.77,0,0,Math.PI/2);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/8;
      b.add(block,ivory,x+Math.sign(x)*.077,r,z,.012,.012,r*1.58,a);
    }
  }
  const steel=0x718491;
  if(kind==="cart"){
    box(dark,0,.27,0,1.57,.16,2.82);
    box(teal,0,.386,0,1.54,.11,2.79);
    box(teal,0,.611,-1.21,1.58,.42,.52);
    box(ivory,0,.61,1.16,1.56,.52,.32);
    box(0x17505a,0,.522,-1.482,1.15,.145,.03);
    for(const z of [-.43,.55]){
      box(dark,0,.523,z,1.3,.247,.43);
      box(ivory,0,.696,z,1.43,.13,.436);
      box(ivory,0,.948,z+.233,1.46,.47,.101);
      rod(dark,.026,[-.7,1.104,z+.33],[-.7,1.226,z+.33],[.7,1.226,z+.33],[.7,1.104,z+.33]);
    }
    for(const s of [-1,1]){
      for(const z of [-1.025,1.01])wheel(.74*s,z,.24);
      rod(dark,.033,[s*.73,.69,1.2],[s*.73,2.067,1.2]);
      rod(dark,.033,[s*.73,2.067,-.85],[s*.73,.65,-1.22]);
      box(0xffefac,s*.557,.71,-1.49,.313,.12,.04);
      box(0xff6449,s*.644,.682,1.341,.14,.15,.05);
      box(dark,s*.81,1.37,-1.104,.209,.145,.12);
    }
    for(const s of [-1,1]){
      box(ivory,0,2.137,s*1.254,1.81,.096,.47);
      box(teal,.808*s,2.085,0,.19,.075,2.98);
      box(teal,0,2.085,1.448*s,1.81,.075,.092);
    }
    rod(dark,.041,[-.366,.61,-1.12],[-.366,1.11,-.842]);
    b.add(tire,dark,-.366,1.11,-.842,.181,.181,.181,-.7);
  }else{
    for(const z of [-1.01,1.026])wheel(0,z,.327);
    for(const z of [-.46,.498]){
      rod(teal,.038,[0,.76,z],[0,.34,z-.13],[0,.766,z-.385]);
      rod(teal,.038,[0,.69,z],[0,.71,z-.384]);
      rod(dark,.026,[0,.52,z],[0,.836,z]);
      box(dark,0,.843,z,.229,.08,.274);box(brass,0,.882,z,.217,.028,.232);
      rod(dark,.024,[0,.68,z-.392],[0,1.104,z-.407]);
      rod(steel,.018,[-.31,1.104,z-.36],[0,1.104,z-.41],[.31,1.104,z-.36]);
      for(const s of [-1,1])box(dark,s*.236,1.105,z-.36,.149,.044,.045);
    }
    for(const s of [-1,1]){
      rod(teal,.027,[.068*s,.32,1.026],[.068*s,.32,-.59]);
      rod(steel,.025,[.068*s,.326,1.026],[0,.753,.49]);
      rod(steel,.03,[.068*s,.326,-1.01],[0,.745,-.854]);
    }
    rod(teal,.037,[0,.706,-.46],[0,.69,.45]);
    box(brass,0,.817,-1.017,.26,.211,.232);
  }
  const mesh=new T.Mesh(b.finish(),material);
  block.dispose();plate.dispose();tire.dispose();mesh.castShadow=mesh.receiveShadow=true;
  return mesh;
}
const point=new T.Vector3(),tilt=new T.Euler(0,0,0,"YXZ");
const ground=(x,z)=>surfaceAt(x,z)+hill(x,z);
const clamp=(v,limit)=>Math.max(-limit,Math.min(limit,v));

// Fit the axle line to the walkable mesh, including the mound. The cabin,
// occupants and handlebars all rotate about the same tyre contact plane.
function frame(kind,x,z,heading,height,steer,speed){
  const road=kind==="roadMoto";
  const spec=motors[road?"moto":kind],a=heading*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  const front=spec?-spec.axles[0][0]:1.01,rear=spec?spec.axles[1][0]:1.01;
  const half=spec?spec.track:kind==="cart"?.74:0;
  const sample=road?drivingHeight:ground;
  const f=sample(x+s*front,z-c*front,height),b=sample(x-s*rear,z+c*rear,height);
  // YXZ rotation applies pitch after bank. Project the cross slope onto
  // the pitched plane so four wheels touch on diagonal descents too.
  const pitch=clamp(Math.atan2(f-b,front+rear),.62);
  const bank=half?clamp(Math.atan2((ground(x+c*half,z+s*half)-ground(x-c*half,z-s*half))*Math.cos(pitch),2*half),.62)
    :road?-steer*.59*(1-Math.exp(-Math.max(0,speed)/10)):
      -steer*Math.min(1,Math.max(0,speed)/8)*(kind==="moto"?.34:.13);
  tilt.set(pitch,-a,bank);
  return height+clamp((f*rear+b*front)/(front+rear)-height,.12)+.006;
}
function place(p){
  const r=p.daeguRide,q=localDaegu(p),steer=r.steer||0;
  const speed=Math.hypot(p.vx||0,p.vy||0);
  const h=frame(r.kind,q.x,q.z,p.heading,r.h,steer,speed);
  return {h,steer};
}
export function riverSeat(p,clock,root,grips){
  const r=p.daeguRide;
  if(!isRiverRide(r))return null;
  const tandem=r.kind==="tandem",bike=r.kind==="moto"||r.kind==="roadMoto";
  const seat={heading:p.heading},spec=motors[bike?"moto":r.kind],passenger=!!r.seat;
  const fit=spec?.seats[passenger?1:0],top=fit?fit.top:tandem?.89:.76;
  const {h,steer}=place(p);
  const [u,v]=riverFleet[r.kind].seats[r.seat??0];
  point.set(u,top+root,v).applyEuler(tilt);
  seat.x=p.x+point.x;seat.y=p.y+point.z;seat.base=h+point.y;
  seat.river=true;seat.pitch=-tilt.x;seat.bank=-tilt.z;
  if(fit){
    seat.lean=fit.lean;
    const [x,y,z]=fit.peg;
    seat.peg={x,y:y-top-root,z};
    seat.bar=bike;
  }
  if(tandem||!passenger||bike){
    const turn=spec?steer*spec.lock:0;
    for(let i=0;i<2;i++){
      const dx=(i?1:-1)*(spec?spec.grip:tandem?.225:.155);
      const hand=grips[i];
      if(bike&&passenger)hand.set((i?1:-1)*.199,.868-top-root,-.067);
      else if(spec)hand.set(dx*Math.cos(turn),spec.controls[1]-top-root+(bike?0:dx*Math.sin(turn)),
        -spec.controls[2]+v+(bike?dx*Math.sin(turn):0));
      else hand.set(dx,(tandem?1.1:1.13)-top-root,tandem?.36:.392);
    }
    seat.grips=grips;
  }
  if(tandem)seat.pedal=r.pedal?(clock-r.start)*.007:0;
  return seat;
}
export function drawRiverRides(parent){
  const fleet=new Map(),stands=[];
  let mat,last;
  function pool(kind){
    if(!fleet.has(kind)){
      mat??=new T.MeshStandardMaterial({vertexColors:true,roughness:.53,metalness:.08});
      const template=motors[kind]?buildMotor(kind,mat):{rig:assemble(kind,mat)};
      fleet.set(kind,{...template,active:[],used:0});
    }
    return fleet.get(kind);
  }
  function showroom(){
    for(const [kind,u,v,heading] of [["cart",-7.2,1,24],["formula",-4.65,.57,26],["moto",4.8,.73,-30],["tandem",6.31,1,-24]]){
      const sample=pool(kind),m=(sample.parked??sample.rig).clone(),x=riverHire.x+u,z=riverHire.z+v;
      m.position.set(x,frame(kind,x,z,heading,ground(x,z),0,0),z);
      m.rotation.copy(tilt);parent.add(m);stands.push(m);
    }
  }
  return (state,camera,walkers=[])=>{
    if(camera.position.x> -10900&&!fleet.size&&!state.me.parkedRiver&&state.me.daeguRide?.kind!=="roadMoto"&&
      !state.peers.some(p=>p.parkedRiver?.kind==="roadMoto"||p.daeguRide?.kind==="roadMoto"))return;
    const near=(camera.position.x-riverHire.x)**2+(camera.position.z-riverHire.z)**2<145**2;
    const dt=clamp((state.clock-last)*.001||0,.12);last=state.clock;
    if(near&&!stands.length)showroom();
    for(const m of stands)m.visible=near;
    for(const f of fleet.values())f.used=0;
    function draw(p){
      // A passenger may also have a different vehicle parked elsewhere.
      // Only the driver contributes a moving rig to the shared pool.
      const driving=isRiverRide(p.daeguRide)&&!p.daeguRide.driver;
      const r=driving?p.daeguRide:p.parkedRiver;
      if(!r)return;
      const q=localDaegu(driving?p:r);
      if((q.x-camera.position.x)**2+(q.z-camera.position.z)**2>160**2)return;
      const kind=r.kind==="roadMoto"?"moto":r.kind;
      const f=pool(kind),i=f.used++;
      if(!f.active[i]){f.active[i]=f.rig.clone();parent.add(f.active[i]);}
      const m=f.active[i],{h,steer}=driving?place(p):
        {h:frame(r.kind,q.x,q.z,r.heading,(r.kind==="roadMoto"?drivingHeight:ground)(q.x,q.z),0,0),steer:0};
      m.visible=true;m.position.set(q.x,h,q.z);m.rotation.copy(tilt);
      if(motors[kind]){
        const speed=driving?-(p.vx||0)*Math.sin(tilt.y)-(p.vy||0)*Math.cos(tilt.y):0;
        steerMotor(m,kind,steer,speed,dt);
      }
    }
    draw(state.me);for(const p of state.peers)draw(p);
    for(const p of walkers)if(p.outing==="river")draw(p);
    for(const f of fleet.values())for(let i=f.used;i<f.active.length;i++)f.active[i].visible=false;
  };
}
