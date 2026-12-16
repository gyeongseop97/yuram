import {profile,cushion} from "./model-profiles.js";
import {addObstacle,platformAt} from "./layout.js";
import {bikeDocks,bikePassengerOffset,bikeRackSize} from "./sejong-bike.js";

const tau=Math.PI*2;
const sides=[-1,1];
const axleY=.226,wheelbase=.418;
const silver=0xdadfd6,green=0x39ad66,deepGreen=0x1e6f4b,rubber=0x232c29;
const steel=0x74837e,black=0x25332f;
const modelCache=new WeakMap();
const distantDocks=new WeakMap();
const ridingSegments={rod:8,seatX:12,seatY:8,bend:12,tube:7,ring:36};
const distantSegments={rod:4,seatX:8,seatY:4,bend:6,tube:4,ring:20};
const dockSurfaces=new WeakMap();
// Finished paving levels under each rack, including the flush street and garden paths.
const dockPaving={
  "city-hall":.039,"cheonggye":.061,"gwanghwamun":.025,"gyeongbokgung":.020,
  "jeongdong-fountain":.044,"seoul-plaza":.039,"city-council":.039,"culture-shelter":.025,
  "plaza-east":.016,"palace-museum":.008,"folk-museum":.017,
  "cheonggye-gwanggyo":.039,"uijeongbu":.068
};
const dockLevel=dock=>Math.max(dockPaving[dock.id]??.024,platformAt(dock.x,dock.y));

// Positions in metres in the rider group's coordinates. Positive Z points forward.
export const bikeFit={saddleY:.599,gripX:.192,gripY:.859,gripZ:.304,crankY:.274,crankZ:.088,pedalX:.134,pedalRadius:.091,steerZ:.353};
export const bikeRearFit={saddleY:.572,pegX:.164,pegY:.184,pegForward:.19};

export function bikePedal(side,angle){
  const phase=side<0?angle:angle+Math.PI;
  return {x:side*bikeFit.pedalX,y:bikeFit.crankY+Math.cos(phase)*bikeFit.pedalRadius,
    z:bikeFit.crankZ+Math.sin(phase)*bikeFit.pedalRadius};
}

function complete(steps){
  let step=steps.next();
  while(!step.done)step=steps.next();
  return step.value;
}
function* createBikeParts(T,segments,material){
  const unit=new T.BoxGeometry(1,1,1),cylinder=new T.CylinderGeometry(1,1,1,segments.rod),sphere=new T.SphereGeometry(1,segments.seatX,segments.seatY);
  const up=new T.Vector3(0,1,0),transform=new T.Object3D();
  const v=coords=>new T.Vector3(...coords);
  const piece=(geometry,color,position,scale=[1,1,1],rotation=[0,0,0])=>{
    transform.position.fromArray(position);transform.scale.fromArray(scale);transform.rotation.fromArray(rotation);
    transform.updateMatrix();return {geometry,color,matrix:transform.matrix.clone()};
  };
  const block=(position,size,color)=>piece(unit,color,position,size);
  const ball=(position,size,color)=>piece(sphere,color,position,size);
  function rod(start,end,radius,color){
    const a=v(start),b=v(end),axis=b.clone().sub(a),length=axis.length();
    transform.position.copy(a).lerp(b,.5);transform.scale.set(radius,length,radius);
    transform.quaternion.setFromUnitVectors(up,axis.normalize());transform.updateMatrix();
    return {geometry:cylinder,color,matrix:transform.matrix.clone()};
  }
  function bend(points,radius,color){
    return piece(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v)),segments.bend,radius,segments.tube,false),color,[0,0,0]);
  }
  function ring(radius,width,color,y,z,arc=tau){
    return piece(new T.TorusGeometry(radius,width,segments.tube,segments.ring,arc),color,[0,y,z],[1,1,1],[0,Math.PI/2,0]);
  }
  // Bake the painted parts once, so each rider needs only the frame and moving-part meshes.
  function* combine(parts){
    let vertices=0,corners=0;
    for(const {geometry} of parts){
      vertices+=geometry.attributes.position.count;
      corners+=geometry.index?.count??geometry.attributes.position.count;
    }
    const positions=new Float32Array(vertices*3),normals=new Float32Array(vertices*3),colors=new Float32Array(vertices*3);
    const indices=vertices>65535?new Uint32Array(corners):new Uint16Array(corners);
    const vertex=new T.Vector3(),normalMatrix=new T.Matrix3(),tint=new T.Color();
    let vertexOffset=0,indexOffset=0;
    for(const {geometry,color,matrix} of parts){
      const {position,normal}=geometry.attributes;
      normalMatrix.getNormalMatrix(matrix);
      if(color!=null)tint.setHex(color);
      const painted=geometry.attributes.color;
      if(painted)colors.set(painted.array,vertexOffset*3);
      for(let i=0;i<position.count;i++){
        const offset=(vertexOffset+i)*3;
        vertex.fromBufferAttribute(position,i).applyMatrix4(matrix).toArray(positions,offset);
        vertex.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix).toArray(normals,offset);
        if(!painted)tint.toArray(colors,offset);
        if(i%1024===1023)yield;
      }
      const count=geometry.index?.count??position.count;
      for(let i=0;i<count;i++)indices[indexOffset+i]=vertexOffset+(geometry.index?.getX(i)??i);
      vertexOffset+=position.count;indexOffset+=count;
      yield;
    }
    const result=new T.BufferGeometry();
    result.setAttribute("position",new T.BufferAttribute(positions,3));
    result.setAttribute("normal",new T.BufferAttribute(normals,3));
    result.setAttribute("color",new T.BufferAttribute(colors,3));
    result.setIndex(new T.BufferAttribute(indices,1));
    result.computeBoundingSphere();
    return result;
  }

  const {saddleY,gripX,gripY,gripZ,crankY,crankZ,pedalX,pedalRadius}=bikeFit;
  const fine=segments.ring>24;
  const wheel=[ring(.206,.020,rubber,0,0),ring(.186,.011,green,0,0),ring(.178,.004,steel,0,0),
    rod([-.046,0,0],[.046,0,0],.024,steel)];
  if(fine)wheel.push(ring(.199,.004,0xedeadc,0,0),ring(.038,.0045,silver,0,0));
  const spokes=fine?20:10;
  for(let i=0;i<spokes;i++){
    const angle=tau*i/spokes;
    wheel.push(rod([i%2?.019:-.019,.016*Math.cos(angle+.9),.016*Math.sin(angle+.9)],
      [0,.184*Math.cos(angle),.184*Math.sin(angle)],fine?.0017:.0024,0x9ba9ad));
  }
  wheel.push(block([0,.141,.076],[.015,.038,.012],0xfaa34b));
  yield;
  // Contoured saddle: flared sit-bone cups, waist and slim nose.
  const saddle=profile(T,[[-.117,.018,.008,0,-.003],[-.105,.066,.022],[-.078,.092,.031],
    [-.048,.096,.033],[-.012,.083,.027],[.018,.062,.022],[.055,.037,.019],
    [.104,.031,.017],[.122,.022,.013],[.128,.007,.005]],{axis:"z",sides:fine?16:8,
    shape:(x,v,z)=>[x,v+.010*Math.sin((z+.11)*17)+.004*Math.cos(x*65),z]});
  const frame=[
    bend([[0,.643,.353],[0,.518,.323],[0,.371,.231],[0,.298,.15],[0,crankY,crankZ]],.031,silver),
    bend([[0,.565,.34],[0,.429,.223],[0,.416,.134],[0,.418,.043]],.016,green),
    rod([0,crankY,crankZ],[0,.49,.011],.030,silver),rod([0,.427,.033],[0,.582,-.019],.019,steel),
    piece(saddle,0x413432,[0,saddleY-.023,0]),
    ring(.238,.014,green,axleY,-wheelbase,Math.PI),
    piece(cushion(T,"pad"),deepGreen,[0,.502,-.427],[.185,.034,.309]),
    block([0,.492,-.591],[.084,.039,.019],0xb84038),
    rod([-.054,crankY,crankZ],[.054,crankY,crankZ],.042,steel),
    rod([.043,crankY,crankZ],[.062,crankY,crankZ],.074,deepGreen),
    bend([[.055,.224,-.422],[.055,.321,-.375],[.055,.349,.08],[.055,.31,.142]],.014,green),
    rod([.055,.206,-.419],[.055,.209,.088],.007,black)
  ];
  for(const side of sides){
    frame.push(rod([side*.04,axleY,-wheelbase],[side*.05,crankY,crankZ],.015,silver),
      rod([side*.049,axleY,-wheelbase],[side*.025,.47,.018],.015,silver),
      rod([side*.079,.505,-.547],[side*.044,axleY,-wheelbase],.009,steel),
      rod([side*.084,.52,-.55],[side*.084,.52,-.305],.010,silver));
  }
  yield;
  const rearZ=-bikePassengerOffset;
  const rear=[piece(cushion(T,"pad"),deepGreen,[0,.521,rearZ],[.219,.04,.282]),
    piece(cushion(T),0x453738,[0,bikeRearFit.saddleY-.026,rearZ],[.244,.057,.269])];
  for(const side of sides){
    const x=side*bikeRearFit.pegX,z=rearZ+bikeRearFit.pegForward;
    rear.push(rod([side*.04,axleY,-wheelbase],[x,bikeRearFit.pegY,z],.014,steel),
      rod([side*.094,.528,rearZ-.102],[side*.049,axleY,-wheelbase],.014,silver),
      block([x,bikeRearFit.pegY,z],[.092,.022,.068],black));
  }
  const steerZ=bikeFit.steerZ,steerY=.63;
  const gy=gripY-steerY,gz=gripZ-steerZ;
  const rubberGrip=profile(T,[[-.061,.011],[-.059,.017],[-.055,.019],[-.05,.019],[-.047,.016],
    [-.031,.015],[.02,.0155],[.045,.0165],[.049,.019],[.054,.019],[.059,.015],[.06,.008]],
    {axis:"x",sides:fine?14:8,key:"bike-grip-"+fine});
  const front=[
    rod([0,-.034,0],[0,gy-.017,0],.016,steel),
    bend([[-.157,gy,gz],[-.126,gy,gz],[-.077,gy-.009,-.018],[0,gy-.028,0],
          [.077,gy-.009,-.018],[.126,gy,gz],[.157,gy,gz]],.012,silver),
    rod([-.029,gy-.028,0],[.029,gy-.028,0],.021,steel),
    rod([0,gy-.014,0],[0,gy-.004,0],.013,black),
    ring(.241,.013,green,axleY-steerY,wheelbase-steerZ,Math.PI),
    piece(cushion(T,"pad"),black,[0,-.045,.119],[.202,.018,.163]),
    ball([0,-.054,.214],[.034,.026,.042],black),ball([0,-.054,.239],[.026,.022,.02],0xffebb0)
  ];
  for(const side of sides){
    front.push(piece(rubberGrip,0x473834,[side*gripX,gy,gz],[1,1,1],[0,side<0?Math.PI:0,0]),
      bend([[side*.012,-.016,0],[side*.043,-.073,.013],[side*.044,-.321,.038],[side*.044,axleY-steerY,wheelbase-steerZ]],.018,silver));
    if(fine)front.push(
      rod([side*.119,gy,gz],[side*.135,gy,gz],.0185,black),
      rod([side*.246,gy,gz],[side*.251,gy,gz],.014,steel),
      bend([[side*.128,gy,gz],[side*.127,gy-.009,gz+.031],[side*.158,gy-.019,gz+.054],
        [side*.204,gy-.028,gz+.052],[side*.218,gy-.026,gz+.044]],.005,steel),
      ball([side*.218,gy-.026,gz+.044],[.0065,.0065,.0065],black),
      bend([[side*.127,gy-.01,gz+.022],[side*.119,.19,.042],[side*.054,.118,.071],[side*.018,-.07,.013]],.003,black));
  }
  // A flared metal basket with continuous rolled lips and tapered ribs.
  const rim=(a,t)=>[Math.sin(a)*(.093+.026*t),-.042+.128*t,.126+Math.cos(a)*(.072+.021*t)];
  for(const t of fine?[0,.5,.93,1]:[0,1]){
    const path=Array.from({length:16},(_,i)=>v(rim(tau*i/16,t)));
    front.push(piece(new T.TubeGeometry(new T.CatmullRomCurve3(path,true),fine?24:12,t===1?.006:.0035,5,true),black,[0,0,0]));
  }
  for(let j=0,n=fine?24:12;j<n;j++)front.push(rod(rim(j*tau/n,0),rim(j*tau/n,1),.003,black));
  const crank=sides.map(side=>rod([side*.050,0,0],[side*pedalX,-side*pedalRadius,0],.013,steel));
  const pedal=[block([0,0,0],[.104,.022,.071],black),block([0,0,.036],[.076,.012,.004],0xe0a350)];
  const rack=[block([0,.055,0],[3.93,.11,.15],0x969d94),block([0,.055,.59],[3.93,.11,.15],0x969d94)];
  for(const x of [-1.40,-.47,.47,1.40])for(const side of sides)rack.push(
    bend([[x+side*.128,.10,.30],[x+side*.128,.31,.36],[x+side*.128,.43,.57],
      [x+side*.128,.31,.76],[x+side*.128,.10,.80]],.026,steel));
  const result={material,steerY,steerZ};
  for(const [key,parts] of Object.entries({wheel,frame,rear,front,crank,pedal,rack}))result[key]=yield* combine(parts);
  // Stationary display bikes share the rider's exact wheels, colours and zero-angle pose.
  // Fold the seven independently animated meshes into one reusable mesh for dock instances.
  result.parkedSteps=function*(){
    const {group}=assembleRidingBike(T,result,false),meshes=[];
    group.updateMatrixWorld(true);
    group.traverse(mesh=>{if(mesh.isMesh)meshes.push({geometry:mesh.geometry,matrix:mesh.matrixWorld});});
    return yield* combine(meshes);
  };
  return result;
}

function bikeParts(T){
  if(!modelCache.has(T)){
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.69,metalness:.055});
    modelCache.set(T,complete(createBikeParts(T,ridingSegments,material)));
  }
  return modelCache.get(T);
}

function distantDockGeometry(T,material){
  if(!distantDocks.has(T)){
    const parts=complete(createBikeParts(T,distantSegments,material));
    distantDocks.set(T,{parked:complete(parts.parkedSteps()),rack:parts.rack});
  }
  return distantDocks.get(T);
}

// Parked Gyeongju bicycles can be prepared between frames. A rider or a
// synchronous Seoul dock can populate the same cache while this work is paused.
export function* prepareParkedBikes(T){
  if(!modelCache.has(T)){
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.69,metalness:.055});
    const built=yield* createBikeParts(T,ridingSegments,material);
    if(!modelCache.has(T))modelCache.set(T,built);
  }
  const parts=modelCache.get(T);
  if(!parts.parkedGeometry){
    const parked=yield* parts.parkedSteps();
    parts.parkedGeometry??=parked;
  }
  if(!distantDocks.has(T)){
    const distant=yield* createBikeParts(T,distantSegments,parts.material);
    const parked=yield* distant.parkedSteps();
    if(!distantDocks.has(T))distantDocks.set(T,{parked,rack:distant.rack});
  }
}

function paintedMesh(T,geometry,material){
  const mesh=new T.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;return mesh;
}

export function makeRidingBike(T,{rearSeat=false}={}){
  return assembleRidingBike(T,bikeParts(T),rearSeat);
}

function assembleRidingBike(T,parts,rearSeat){
  const group=new T.Group(),front=new T.Group(),crank=new T.Group();
  const frame=paintedMesh(T,parts.frame,parts.material),backWheel=paintedMesh(T,parts.wheel,parts.material);
  const frontWheel=paintedMesh(T,parts.wheel,parts.material);
  group.name="따릉이";
  backWheel.position.set(0,axleY,-wheelbase);
  front.position.set(0,parts.steerY,parts.steerZ);
  frontWheel.position.set(0,axleY-parts.steerY,wheelbase-parts.steerZ);
  front.add(paintedMesh(T,parts.front,parts.material),frontWheel);
  crank.position.set(0,bikeFit.crankY,bikeFit.crankZ);
  crank.add(paintedMesh(T,parts.crank,parts.material));
  const pedals=sides.map(side=>{
    const pedal=paintedMesh(T,parts.pedal,parts.material);
    pedal.position.set(side*bikeFit.pedalX,-side*bikeFit.pedalRadius,0);crank.add(pedal);
    return pedal;
  });
  group.add(frame,backWheel,front,crank);
  if(rearSeat){
    const seat=paintedMesh(T,parts.rear,parts.material);
    seat.name="따릉이 뒷좌석";group.add(seat);
  }
  let wheelAngle=0,pedalAngle=0;
  return {group,get pedalAngle(){return pedalAngle;},update(travel,steer=0){
    wheelAngle=(wheelAngle+travel/axleY)%tau;pedalAngle=(pedalAngle+travel*tau/2.6)%tau;
    frontWheel.rotation.x=backWheel.rotation.x=wheelAngle;
    front.rotation.y=steer;crank.rotation.x=pedalAngle;
    for(const pedal of pedals)pedal.rotation.x=-pedalAngle;
    return pedalAngle;
  }};
}

function dockSign(T,name){
  const canvas=document.createElement("canvas");canvas.width=384;canvas.height=192;
  const context=canvas.getContext("2d");
  context.fillStyle="#e7eed8";context.fillRect(0,0,384,192);
  context.fillStyle="#176447";context.fillRect(7,7,370,178);
  context.textAlign="center";context.textBaseline="middle";context.fillStyle="#f2f6dd";
  context.font="700 74px sans-serif";context.fillText(name,192,74);
  context.font="600 30px sans-serif";context.fillText("대여 · 반납",192,146);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map:texture,roughness:.84});
}

export function registerBikeDocks(docks=bikeDocks){
  for(const dock of docks){
    if(dockSurfaces.has(dock))continue;
    // Capture the sidewalk before the rack itself appears in platform queries.
    const level=dockLevel(dock);
    dockSurfaces.set(dock,level);
    addObstacle(dock.x,dock.y,bikeRackSize.width,bikeRackSize.depth,Math.PI-dock.heading*Math.PI/180,level+1.49);
  }
}

export function buildBikeDocks(T,scene,{wx,wz,box,cylinder},{docks=bikeDocks,register=true,height=()=>0,signName="따릉이",registerLod}={}){
  if(register)registerBikeDocks(docks);
  const parts=bikeParts(T),signs=parts.dockSigns??=new Map(),signPanel=new T.PlaneGeometry(.76,.38);
  const parkedGeometry=parts.parkedGeometry??=complete(parts.parkedSteps());
  if(registerLod){
    const far=distantDockGeometry(T,parts.material);
    registerLod(parkedGeometry,far.parked,75);
    registerLod(parts.rack,far.rack,75);
  }
  if(!signs.has(signName))signs.set(signName,dockSign(T,signName));
  const signMaterial=signs.get(signName);
  for(const dock of docks){
    const group=new T.Group(),angle=Math.PI-dock.heading*Math.PI/180;
    group.name=dock.name;
    const level=(dockSurfaces.get(dock)??dockLevel(dock))+height(dock);
    group.position.set(wx(dock.x),level,wz(dock.y));group.rotation.y=angle;
    scene.add(group);
    group.add(paintedMesh(T,parts.rack,parts.material));
    for(const x of [-1.40,-.47,1.40]){
      const parked=paintedMesh(T,parkedGeometry,parts.material);
      parked.position.x=x;group.add(parked);
    }
    cylinder(0x759186,1.61,.62,-.61,.043,1.24,8,group);
    box(deepGreen,1.61,1.30,-.61,.80,.42,.058,group);
    for(const side of sides){
      const sign=new T.Mesh(signPanel,signMaterial);
      sign.position.set(1.61,1.30,-.61+side*.031);sign.rotation.y=side<0?Math.PI:0;
      group.add(sign);
    }
  }
}
