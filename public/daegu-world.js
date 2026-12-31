import {createFootTraffic} from "./daegu-foot-traffic.js";
import {cityVisitors} from "./daegu-strollers.js";
import {createDaeguRoadClearance} from "./daegu-road-clearance.js";
import {roads as cityRoads} from "./daegu-layout.js";
import {streetLife,cafeBreaks} from "./daegu-hours.js";
import {npcLink} from "./npc-link.js";
import {createNpcBumps} from "./daegu-npc-bumps.js";
import {marketPeople} from "./dongseong-people.js";
import {mountainScene} from "./palgong-scene.js";
import {insideChurch,churchCamera,church} from "./daegu-cathedral.js";
import {createCathedral} from "./daegu-cathedral-scene.js";
import {poseBusker,buildBandstand} from "./daegu-busking-scene.js";
import {createWest} from "./daegu-west-scene.js";
import {createOverpasses} from "./daegu-overpass-scene.js";
import {createInterchangeSigns} from "./daegu-interchange-signs.js";
import {drivingHeight} from "./daegu-car-motion.js";
import {drawRiverRides,riverSeat} from "./daegu-river-rides.js";
import {hill,arcWall} from "./daegu-river.js";
import {riverCafe,cafeInside,cafeWall,riverCafeBenches} from "./daegu-river-cafe.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {spark,groundY} from "./daegu-spark.js";
import {createSpark} from "./daegu-spark-scene.js";
import {createStreetStaff} from "./daegu-outdoor-staff.js";
import {createVenuePeople} from "./daegu-venue-people.js";
import {createDaeguScene} from "./daegu-scene.js";
import {createVenue} from "./daegu-venue-scene.js";
import {venueBenches,venueFloor,venueHeight,venueCameraBlocked} from "./daegu-venue.js";
import {localDaegu} from "./region-coordinates.js";
import {drawTransit} from "./daegu-transport.js";
import {createTennisScene} from "./daegu-tennis-scene.js";
import {createWaterPark,poseSwimmer} from "./daegu-pool-scene.js";
import {drawSignals} from "./daegu-signals-scene.js";
import {steerResident} from "./daegu-pedestrians.js";
import {daeguWalkable as streetWalkable} from "./daegu-layout.js";
import {drawCars} from "./daegu-car-scene.js";
import {suspension} from "./daegu-car-road.js";
import {carSpec} from "./daegu-car.js";
export {residentStreets} from "./daegu-resident-streets.js";
export function createDaeguWorld(parent,origin,kit,walkerModels){
  const pass=mountainScene(parent,kit.refreshShadows);
  const city=createDaeguScene(parent,origin,kit,walkerModels);
  const west=createWest(parent,kit),bandstand=buildBandstand(parent);
  const overpasses=createOverpasses(parent);
  const roadSigns=createInterchangeSigns(parent,kit);
  const rides=drawRiverRides(parent);
  const streetStaff=createStreetStaff(parent,walkerModels,city.surface,kit.chatTexture);
  const venueStaff=createVenuePeople(parent,walkerModels,kit.chatTexture);
  const nearBuses=[],churchY=surfaceAt(church.x,church.z)+.04;
  const cafeY=surfaceAt(riverCafe.x,riverCafe.z)+.04;
  let cathedral,park;
  const venueInside=p=>venueFloor(localDaegu(p))>=0;
  const venue=createVenue(parent,kit),transit=drawTransit(parent,kit,walkerModels,nearBuses);
  const tunnels=createDaeguRoadClearance(cityRoads.filter(r=>r.tunnel));
  const footTraffic=createFootTraffic();
  const bumps=createNpcBumps(streetWalkable,npcLink);
  const cars=drawCars(parent,walkerModels,kit.refreshShadows,bumps),signals=drawSignals(parent),sport=createTennisScene(parent,walkerModels),pools=createWaterPark(parent);
  return {
    inTunnel:(x,z)=>!tunnels.isClear(x,z,0,{accept:()=>true}),
    streetLife,resolveCrowd:footTraffic.resolve,
    marketPeople:(clock,anchor,players,sparse)=>marketPeople(clock,anchor,players,sparse,footTraffic.held),
    cityVisitors(clock,anchor,players,sparse,locals,weather){
      cafeBreaks(this.benches,city.benches.length,players,locals,clock,anchor,sparse,weather);
      return cityVisitors(clock,anchor,players,sparse,locals,footTraffic.held);
    },riverSeat,syncPeople:npcLink.sync,reactToCars:bumps.update,
    roadPitch(position){
      const {x,z}=localDaegu(position),angle=position.heading*Math.PI/180;
      const dx=1.35*Math.sin(angle),dz=-1.35*Math.cos(angle);
      const h=position.daeguRide.h;
      return Math.atan2(drivingHeight(x+dx,z+dz,h)-drivingHeight(x-dx,z-dz,h),2.7);
    },
    poseSwimmer(p,m,t){poseSwimmer(p,m,t);poseBusker(p,m,t,walkerModels);},
    hideName:p=>venueInside(p)||p.daeguRide?.kind==="spark"||p.daeguRide?.kind==="busking"||p.daeguRide?.kind==="camp",
    benches:[...city.benches,...venueBenches,...riverCafeBenches(cafeY)],
    avoidCars(p,floor){steerResident(p,floor,streetWalkable);},
    surface(p){
      if(p.daeguRide?.kind==="car"){
        const {x,z}=localDaegu(p);
        const h=drivingHeight(x,z,p.daeguRide.h);
        return h+.003+suspension(x,z,p.heading,carSpec(p.daeguRide.model),h).heave;
      }
      if(p.daeguRide)return p.daeguRide.h;
      const local=localDaegu(p);
      if(insideChurch(local))return churchY;
      if(cafeInside(local))return cafeY;
      return venueFloor(local)<0?city.surface(p)+hill(local.x,local.z):venueHeight(local);
    },
    // 발밑 바닥의 종류. 탈것 위와 실내는 false(땅을 딛고 있지 않다).
    feel(p){
      if(p.daeguRide)return false;
      const local=localDaegu(p);
      if(insideChurch(local)||cafeInside(local)||venueFloor(local)>=0)return false;
      return city.feel(p);
    },
    cameraBlocked(p,h,anchor){
      if(anchor?.daeguRide&&anchor.daeguRide.kind!=="car")return false;
      const local=localDaegu(p);
      if(local.x<-11975&&cafeInside(localDaegu(anchor))&&
        (h>cafeY+5.04||!cafeInside(local)||cafeWall(local,.2)))return true;
      if(insideChurch(localDaegu(anchor)))return churchCamera(local,h-churchY);
      if(arcWall(local.x,local.z)&&h< -7.4)return true;
      // Avoid a view through the fare box when waiting on a platform.
      // The render pass caches only buses within range of the camera arm.
      for(const bus of nearBuses){
        const dx=local.x-bus.x,dz=local.z-bus.z;
        if(h>bus.base+3.5||h<bus.base-.08||
          Math.abs(dx*bus.c+dz*bus.s)>bus.halfWidth+.16||
          Math.abs(dx*bus.s-dz*bus.c)>bus.halfLength+.16)continue;
        const ax=anchor.x-origin.x-bus.x,az=anchor.y-origin.y-bus.z;
        if(Math.abs(ax*bus.c+az*bus.s)>bus.halfWidth||Math.abs(ax*bus.s-az*bus.c)>bus.halfLength)return true;
      }
      if(venueFloor(localDaegu(anchor))>0&&venueFloor(local)<0)return true;
      return venueFloor(local)>=0?venueCameraBlocked(local,h):city.cameraBlocked(p,h);
    },
    update(state,night,camera,quality,models,sun,intensity,residents,pedestrians,floor){
      const inside=insideChurch(localDaegu(state.me));
      if(inside&&!cathedral)cathedral=createCathedral(parent,churchY);
      if(cathedral&&cathedral.visible!==inside){cathedral.visible=inside;kit.refreshShadows?.();}
      pass(camera.position,quality);
      city.update(state,night,camera,quality,inside);
      west(camera,quality,night,state.clock);
      overpasses(camera,quality);
      roadSigns(camera,quality,night);
      bandstand(camera);
      rides(state,camera,pedestrians);
      venue(state,night,camera,models,walkerModels);
      streetStaff(state,inside||venueInside(state.me)||state.me.daeguRide?.kind==="spark");venueStaff(state);
      const distance2=(camera.position.x-spark.x)**2+(camera.position.z-spark.z)**2;
      const near=!inside&&distance2<1080**2;
      if(near&&!park)park=createSpark(parent,groundY);
      park?.(state.clock,night,near,state.me.daeguRide?.kind==="spark"?state.me.daeguRide.slot??null:null,distance2);
      transit(state,camera,night);
      signals(state.clock,camera,night,quality);
      cars(state,camera,night,quality,sun,intensity,residents,pedestrians,floor);
      sport(state,camera,models);pools(state,camera,night);
    }
  };
}
