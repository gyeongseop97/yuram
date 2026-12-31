import * as T from "three";
import {glazing as glassFinish} from "./finish.js";
import {BUS_WIDTH,BUS_LENGTH} from "./sejong-bus.js";
import {buildSejongBusModels} from "./sejong-bus-model.js";
import {stopFrame} from "./outdoor-fixtures.js";
import {busBoard} from "./transport-signs.js";
import {grade} from "./daegu-grade.js";
import {metroEntrances} from "./daegu-sites.js";
import {transitStops,cityBusAt,fleetCount,cityPose,cityWindow,interval,dwell,linesAt,lineNames,stopName} from "./daegu-transit.js";
import {localDaegu} from "./region-coordinates.js";

const rad=Math.PI/180,navy=0x243445,teal=0x218387,white=0xe8ebdf,steel=0x7e888d;
const chassis=[
  {name:"김광석길 방면",number:"유람 01",summary:"중앙로 · 김광석길",coat:0x277dcf,body:0x194d80},
  {name:"서문시장 방면",number:"유람 01",summary:"중앙로 · 서문시장",coat:0x277dcf,body:0x194d80}
];
const route={name:"대구 도심 관광버스",stops:[],count:fleetCount,at:cityBusAt,
  vehicle:index=>chassis[index%2]};
function board(host,x,y,z,w,h,main,sub,mode="route",angle=0){
  const material=busBoard(T,w,h,main,sub,"#133359","#f5f9ff",mode);
  const plane=new T.Mesh(new T.PlaneGeometry(w,h),material);
  plane.position.set(x,y,z);plane.rotation.y=angle;host.add(plane);
  return plane;
}
// Keep shared station transfer points in place, but put their freestanding
// entrance signs on the adjacent pavement instead of the centre of the road.
const pylonShift={sincheonRail:[-3,-10],chilseong:[1.25,-3.5],myeongdeok:[-1.25,-3.75]};
export function stopAnchor(q){
  const [dx,dz]=pylonShift[q.id]??[0,0];
  return {x:q.x+dx,z:q.z+dz};
}
function stops(root,builder){
  const glass=glassFinish(new T.MeshStandardMaterial({color:0xbad5df,transparent:true,opacity:.34,depthWrite:false}));
  const groups=[];
  for(const q of transitStops){
    if(q.exit||metroEntrances[q.id])continue; // Canopy and marker stream with the entrance tile.
    const g=new T.Group();root.add(g);groups.push(g);
    const {x,z}=stopAnchor(q);
    g.name=q.name;g.position.set(x,grade(x,z),z);
    const {box,finish}=builder(g);
    if(q.kind==="bus"){
      g.rotation.y=(-90-q.heading)*rad;
      stopFrame(T,g);
      // Recess the five uprights into the sloped sidewalk at the river end.
      for(const u of [-2.61,0,2.61])for(const v of u?[-.49,.61]:[-.49])box(u,-.083,v,.171,.346,.171,steel);
      const pane=new T.Mesh(new T.BoxGeometry(5.25,2.03,.048),glass);
      pane.position.set(0,1.265,-.49);g.add(pane);
      const terminal=q.id===(q.sign===1?"kimBus":"marketBus");
      const dest=terminal?"하차 전용":chassis[q.sign===1?0:1].name;
      board(g,0,2.426,.896,5.37,.393,q.name,dest,"stop");
      board(g,1.386,1.505,-.423,1.62,.72,"유람 01",dest);
      board(g,0,2.429,-.823,5.26,.384,q.name,dest,"stop",Math.PI);
    }else{
      const lines=linesAt(q.id),tint=lines.includes("red")?0xc7373e:0x168151;
      const line=lines.map(id=>lineNames[id]).join(" · ");
      // A compact pylon to the side of the actual point keeps the rail
      // concourse and KTX access clear at shared stations.
      box(2.3,.106,0,.84,.698,.705,steel);
      box(2.3,1.735,0,.489,3.04,.402,navy);
      box(2.3,2.932,0,2.664,.984,.295,navy);
      box(2.3,3.492,0,2.73,.154,.339,tint);
      for(const a of [-1,1]){
        board(g,2.3,2.933,a*.158,2.577,.932,q.name,line,"route",a>0?0:Math.PI);
        box(2.3,1.727,a*.214,.204,1.24,.044,tint);
      }
      for(let j=0;j<4;j++)box(2.3,.722+j*.157,.225,.24,.057,.032,white);
    }
    finish();
  }
  return camera=>{
    for(const g of groups)g.visible=g.position.distanceToSquared(camera.position)<220**2;
  };
}

// Below the terrain, move one short tunnel section in the train's local
// frame. Sleeper grids, lights and platforms follow distance, never frame rate.
// The city coordinates still track the actual line, including on the map.
function underground(root,builder,carriage){
  const tube=new T.Group(),platform=new T.Group(),tracks=new T.Group();
  root.add(tube);tube.add(tracks,platform);
  tube.name="지하철 선로";platform.name="승강장";
  const wall=builder(tube),stripe=builder(tracks),station=builder(platform);
  const concrete=0x434c5b,dark=0x161e27,amber=0xe7b12f;
  wall.box(0,-1.25,0,21,.45,330,dark);
  wall.box(0,8.4,0,21,.32,330,dark);
  for(const s of [-1,1]){
    wall.box(s*10.37,3.72,0,.34,9.49,330,concrete);
    wall.box(0,3.71,s*161,20.81,9.46,.24,0x080f19);
    wall.box(s*.727,-.878,0,.134,.226,327,steel);
    wall.box(s*9.974,1.823,0,.22,.144,330,navy);
    wall.box(s*9.974,2.14,0,.22,.111,330,steel);
    for(let i=-15;i<=15;i++){
      stripe.box(s*9.789,3.44,i*9,.541,8.34,.512,0x313b47);
      stripe.box(s*9.481,3.266,i*9,.209,.255,3.516,white);
    }
  }
  for(let i=-132;i<=132;i++)stripe.box(0,-.983,i,2.74,.139,.309,concrete);
  for(let i=-3;i<=3;i++){
    if(i!==0){
      station.box(7.842,3.047,i*8,.632,6.124,.65,white);
      station.box(7.842,1.58,i*8,.662,.238,.69,teal);
    }
    station.box(3.946,5.877,i*8,.44,.133,6.32,white);
  }
  station.box(5.925,-.543,0,8.54,1.061,55.7,0xbec2c4);
  station.box(2.03,.009,0,.331,.031,55.7,amber);
  station.box(5.918,6.225,0,8.52,.273,55.7,0x8f989a);
  station.box(9.327,3,0,.14,6.2,55.7,white);
  station.box(9.221,1.31,0,.157,.342,55.7,navy);
  for(const s of [-1,1]){
    station.box(6.46,.246,s*3.577,.72,.497,3.48,steel);
    station.box(6.82,.83,s*3.577,.17,.67,3.474,teal);
  }
  wall.finish();stripe.finish();station.finish();
  const light=new T.PointLight(0xdfefff,32,14,1.6);light.position.set(.15,3.91,0);tube.add(light);
  const cars=new Map(),boards=new Map();
  return (r,time)=>{
    const waiting=r?.kind==="metroPlatform";
    tube.visible=waiting||r?.kind==="metro";if(!tube.visible)return;
    const stop=waiting?cityWindow(r,time):null;
    const p=cityPose(waiting?{...r,kind:"metro",cabin:true,start:stop.start}:r,waiting?stop.start:time);if(!p){tube.visible=false;return;}
    const local=localDaegu(p);
    if(p.side){
      local.x-=Math.cos(p.vehicleHeading*rad)*p.side;
      local.z-=Math.sin(p.vehicleHeading*rad)*p.side;
    }
    tube.position.set(local.x,p.h,local.z);tube.rotation.y=-p.vehicleHeading*rad;
    tracks.position.z=(p.sign*p.distance)%9;
    platform.position.z=p.platformZ;platform.visible=Math.abs(p.platformZ)<122;
    if(!boards.has(p.platform)){
      const sub=linesAt(p.platform).map(id=>lineNames[id]).join(" · ");
      boards.set(p.platform,board(platform,9.19,2.912,0,5.21,1.20,stopName(p.platform),sub,"route",-Math.PI/2));
    }
    for(const [id,sign] of boards)sign.visible=p.platform===id;
    if(!cars.has(r.line)){
      const car=carriage(r.line);tube.add(car);cars.set(r.line,car);
      const body=builder(car),band=r.line==="red"?0xbc3947:teal;
      // Poles outside the boarding gap, with grab loops and the line band
      // repeated along the windows. Batch the details with the carriage.
      body.box(0,2.59,0,2.82,.09,8.76,0xe6ecec);
      for(const side of [-1,1]){
        body.box(.81*side,2.24,0,.045,.048,8.6,steel);
        body.box(.53*side,2.512,0,.29,.031,8.33,white);
        body.box(0,2.04,side*4.318,2.67,.42,.11,navy);
        board(car,0,2.051,side*4.25,2.26,.34,lineNames[r.line],"대구도시철도","route",side<0?0:Math.PI);
        body.box(side*1.393,2.00,0,.062,.118,8.98,band);
        for(const dir of [-1,1]){
          body.box(side*.827,1.144,dir*1.13,.045,2.29,.046,steel);
          for(let i=0;i<6;i++){
            const z=dir*(1.32+i*.48);
            body.box(side*.813,2.118,z,.033,.22,.038,steel);
            body.box(side*.813,1.913,z,.043,.042,.16,amber);
            body.box(side*1.089,.714,z,.471,.048,.455,i===5?0xc87d85:0x287f94);
            for(const t of [-1,1])body.box(side*.813,1.978,z+t*.051,.033,.147,.032,amber,0,-t*.35);
          }
        }
      }
      for(const s of [-1,1]){
        body.box(0,1.037,s*9.91,2.96,2.62,10.24,0xb6c3c6);
        body.box(0,1.48,s*9.91,2.988,1.084,10.28,navy);
        body.box(0,.689,s*9.91,3.017,.313,10.29,r.line==="red"?0xbc3947:teal);
        body.box(0,.872,s*4.64,2.459,2.51,.349,dark);
        for(let j=0;j<8;j++){
          body.box(s*1.507,1.531,5.56+j*1.26,.058,1.165,.134,steel);
          body.box(s*1.507,1.531,-5.56-j*1.26,.058,1.165,.134,steel);
        }
      }
      body.finish();
    }
    for(const [line,car] of cars){
      car.visible=line===r.line;
      // An outgoing and an incoming train are out of sight in the tunnel
      // at the handoff. Passengers and the platform see the same door clock.
      const age=stop?.age??p.elapsed;
      const outbound=age<(interval+dwell)/2;
      const distance=waiting&&age>dwell?(outbound?-1:1)*1.85*((outbound?age-dwell:interval-age)/1000)**2:0;
      car.position.z=distance;
      car.visible=car.visible&&Math.abs(distance)<102;
      const opening=p.standing?Math.max(0,Math.min(1,age/570,(dwell-age)/710)):0;
      for(const {door,sign} of car.userData.doors)door.position.z=sign*(.4+.78*opening);
    }
  };
}
export function buildCityTransit(parent,kit,models,builder,carriage,nearBuses=[]){
  const visibleStops=stops(parent,builder);
  const surfaceFleet=new T.Group();parent.add(surfaceFleet);
  const buses=buildSejongBusModels(T,surfaceFleet,kit,models,p=>grade(p.x-50000,p.y-40000),undefined,{
    ...route,at(index,time){
      const p=cityBusAt(index,time);
      if(p&&(p.x-ax)**2+(p.y-az)**2<18**2){
        const angle=p.heading*rad;
        nearBuses.push({x:p.x,z:p.y,s:Math.sin(angle),c:Math.cos(angle),base:grade(p.x,p.y),
          halfWidth:BUS_WIDTH/2,halfLength:BUS_LENGTH/2});
      }
      return p&&{...p,x:p.x+50000,y:p.y+40000};
    }
  });
  let metro,ax,az;
  return (state,camera)=>{
    visibleStops(camera);
    const ride=state.me?.daeguRide;
    const below=ride?.kind==="metro"||ride?.kind==="metroPlatform";
    if(below)metro??=underground(parent,builder,carriage);
    metro?.(ride,state.clock);
    const {x,z}=camera.position;
    surfaceFleet.visible=!below&&x>=-1660&&x<=1290&&z>=-410&&z<=944;
    nearBuses.length=0;
    if(surfaceFleet.visible){
      ax=state.me.x-50000;az=state.me.y-40000;
      buses.update(state.clock,state.me);
    }
  };
}
