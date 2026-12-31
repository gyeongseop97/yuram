import * as T from "three";
import {parts} from "./travel-parts.js";
import {contract} from "./drive-contracts.js";
import {carSpec,cabinSeat} from "./daegu-car.js";
import {makeRentalCar} from "./daegu-car-model.js";
import {localDaegu} from "./region-coordinates.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {footBathSeatBase} from "./walker-model.js";

// Optional roof kits share a single mesh per occupation. They are
// separated from the main body to keep rental geometry reusable.
const shared=new Map();
// Height and longitudinal centre of each additional roof, in model space.
const mounts={trek:[1.92,-.12],shuttle:[1.96,-.35],rally:[1.524,-.37],apex:[1.303,-.32],box:[2.049,-.542],mini:[1.74,-.398],coupe:[1.6,-.261],gt:[1.491,-.35],cross:[1.706,-.43],evy:[1.68,-.35],peak:[1.79,-.42],wagon:[1.58,-.45],retro:[1.48,-.39],bmw:[1.494,-.38],g80:[1.534,-.42]};
function roofKit(kind){
  let mesh=shared.get(kind);
  if(mesh)return mesh.clone();
  const batch=parts(T),cube=new T.BoxGeometry();
  const box=(colour,x,y,z,w,h,d)=>batch.add(cube,colour,x,y,z,w,h,d);
  if(kind==="taxi"){
    box(0x19394a,0,.022,0,.52,.044,.22);
    box(0xffcf42,0,.107,0,.48,.13,.18);
    for(const s of [-1,1])for(let i=-2;i<3;i++)box(0x272d39,i*.086,.094+(i%2===0?.022:-.022),s*.093,.042,.042,.008);
  }else if(kind==="bus"){
    box(0x1768bc,0,.063,0,1.25,.175,1.48);
    box(0xf2f6fc,0,.168,0,1.31,.051,1.52);
    box(0x183446,0,.11,.757,.92,.186,.044);
    for(let i=-4;i<=4;i++)box(i<-1?0xffbd38:0x72d9ff,i*.083,.122,.781,.052,.057,.01);
    for(const side of [-1,1]){
      box(0xe3f4fa,side*.852,-1.01,-.04,.022,.136,2.05);
      box(0xf4ba38,side*.863,-1.073,-.04,.02,.027,2.05);
    }
  }else if(kind==="tow"){
    box(0x263643,0,.026,0,1.1,.064,.21);
    for(const s of [-1,1])box(0xff8b04,s*.342,.114,0,.335,.125,.164);
  }else if(kind==="delivery"){
    box(0xf3f2e6,0,.189,0,.88,.364,.55);
    box(0x2dbaa5,0,.38,0,.9,.058,.57);
    for(const s of [-1,1])box(0x304859,s*.291,.212,0,.04,.429,.589);
  }
  cube.dispose();
  mesh=new T.Mesh(batch.finish(),new T.MeshStandardMaterial({vertexColors:true,roughness:.51}));
  shared.set(kind,mesh);return mesh.clone();
}

function towRig(){
  const tow=makeRentalCar(0xf5ad42,"sedan");
  tow.group.rotation.x=-.067;
  const cable=new T.Mesh(new T.BoxGeometry(.114,.081,1.67),new T.MeshStandardMaterial({color:0x303747}));
  cable.position.set(0,.49,2.56);
  cable.rotation.x=.05;
  tow.group.add(cable);
  return tow;
}
export function buildDuty(parent,walkers){
  const riders=[],rigs=[];
  let actors=0,fleet=0,eye,dt=.016,previous;
  function draw(p,floor,seat,clock){
    if(!walkers||actors>=6)return;
    const n=actors++;
    let m=riders[n];
    if(!m){
      m=riders[n]=walkers.create([0x6086bc,0xe19244,0x296f75][n%3],null,null,"shuttle-"+n);
      parent.add(m.group);
    }
    m.group.name=seat?"승객":"승차 대기";
    m.group.visible=true;
    walkers.update(m,{...p,character:n%2?"man":"woman",vx:0,vy:0,stepping:false,running:false},
      {now:clock,clock,delta:dt,turnEase:1,floor,seat});
  }
  function passengers(car,person,model,state){
    const duty=person?.driveDuty,ride=person?.daeguRide;
    if(!duty||ride?.kind!=="car"||ride.driver||!duty.step||state.clock-ride.rollAt<2400)return;
    if(duty.id==="tow"&&fleet<4){
      const rig=rigs[fleet]??(rigs[fleet]=towRig());fleet++;
      if(rig.group.parent!==car.group)car.group.add(rig.group);
      rig.group.visible=true;
      const yaw=(ride.steer||0)*.4;
      rig.group.rotation.y=yaw;
      rig.group.position.set(-2.37*Math.sin(yaw),.109,-4.98);
      rig.update(Math.hypot(person.vx||0,person.vy||0)*dt,0,!!ride.braking,0,3,state.clock,dt);
      return;
    }
    let count=contract(duty.id)?.stops[duty.step-1]?.passengers;
    if(!count||!walkers||!eye||car.group.position.distanceToSquared(eye)>36**2)return;
    const rad=person.heading*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad),floor=car.group.position.y;
    const occupied=p=>p.daeguRide?.driver===person.id&&p.daeguRide?.kind==="car";
    for(let i=carSpec(model).capacity-1;i>0&&count;i--){
      if(occupied(state.me)&&state.me.daeguRide.seat===i||state.peers.some(p=>occupied(p)&&p.daeguRide.seat===i))continue;
      const chair=cabinSeat({model,seat:i});
      const seat={x:person.x-chair.x*c+chair.z*s,y:person.y-chair.x*s-chair.z*c,
        base:footBathSeatBase(floor+chair.y),chair,heading:person.heading,groundY:floor,bank:0,driver:false};
      draw(seat,floor,seat,state.clock);
      count--;
    }
  }
  function detach(car){
    car.dutyKit?.removeFromParent();car.dutyKit=null;car.dutyKey="";
  }
  return {
    begin(state,camera){
      for(let i=0;i<actors;i++)riders[i].group.visible=false;
      // Return every trailer to its own pool before the car scene recycles
      // or disposes an unused shell, even if its driver just disconnected.
      for(let i=0;i<fleet;i++)rigs[i].group.removeFromParent();
      actors=fleet=0;eye=camera.position;
      const {me,clock}=state,d=me.driveDuty;
      dt=Math.max(0,Math.min(.08,(clock-(previous??clock))/1000));previous=clock;
      if(!d||!walkers)return;
      const p=contract(d.id)?.stops[d.step];
      if(!p||!p.passengers||Math.hypot(p.x-me.x,p.y-me.y)>48)return;
      const a={x:p.x+2.19,y:p.y+1.75,heading:309},q=localDaegu(a);
      draw(a,surfaceAt(q.x,q.z),null,clock);
    },
    detach,
    attach(car,person,model,state){
      passengers(car,person,model,state);
      const duty=person?.driveDuty,id=contract(duty?.id)?.type??duty?.id;
      const tag=id==="bus"&&person.assignedDrive?"bus":id==="taxi"||id==="tow"?id:id==="delivery"&&duty.step?"delivery":"";
      if(car.dutyKey===tag)return;
      detach(car);if(!tag)return;
      car.dutyKey=tag;
      const kit=car.dutyKit=roofKit(tag);
      const mount=mounts[model];
      if(mount)kit.position.set(0,mount[0],mount[1]);
      else kit.position.set(0,carSpec(model).seatY+(model==="sport"?.56:1.248),model==="sport"?-1.25:-.35);
      car.group.add(kit);
    }
  };
}
