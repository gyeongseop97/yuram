import {createDaeguScene} from "./daegu-scene.js";
import {createVenue} from "./daegu-venue-scene.js";
import {venueBenches,venueFloor,venueHeight,venueCameraBlocked} from "./daegu-venue.js";
import {localDaegu} from "./region-coordinates.js";
import {drawTransit} from "./daegu-transport.js";
import {drawCars} from "./daegu-car-scene.js";
export {residentStreets} from "./daegu-resident-streets.js";
export function createDaeguWorld(parent,origin,kit,walkerModels){
  const city=createDaeguScene(parent,origin,kit,walkerModels);
  const nearBuses=[];
  const venue=createVenue(parent,kit),transit=drawTransit(parent,kit,walkerModels,nearBuses);
  const cars=drawCars(parent);
  return {
    benches:[...city.benches,...venueBenches],
    surface(p){
      if(p.daeguRide?.kind==="car")return city.surface(p)+.003;
      if(p.daeguRide)return p.daeguRide.h;
      const local=localDaegu(p);
      return venueFloor(local)<0?city.surface(p):venueHeight(local);
    },
    cameraBlocked(p,h,anchor){
      if(anchor?.daeguRide&&anchor.daeguRide.kind!=="car")return false;
      const local=localDaegu(p);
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
    update(state,night,camera,quality,models){
      city.update(state,night,camera,quality);
      venue(state,night,camera,models,walkerModels);
      transit(state,camera,night);
      cars(state,camera,night,quality);
    }
  };
}
