import {createDaeguScene} from "./daegu-scene.js";
import {createVenue} from "./daegu-venue-scene.js";
import {venueBenches,venueFloor,venueHeight,venueCameraBlocked} from "./daegu-venue.js";
import {localDaegu} from "./region-coordinates.js";
import {drawTransit} from "./daegu-transport.js";
export {residentStreets} from "./daegu-resident-streets.js";
export function createDaeguWorld(parent,origin,kit,walkerModels){
  const city=createDaeguScene(parent,origin,kit,walkerModels);
  const venue=createVenue(parent,kit),transit=drawTransit(parent);
  return {
    benches:[...city.benches,...venueBenches],
    surface(p){
      if(p.daeguRide)return p.daeguRide.h;
      const local=localDaegu(p);
      return venueFloor(local)<0?city.surface(p):venueHeight(local);
    },
    cameraBlocked(p,h,anchor){
      if(anchor?.daeguRide)return false;
      const local=localDaegu(p);
      if(venueFloor(localDaegu(anchor))>0&&venueFloor(local)<0)return true;
      return venueFloor(local)>=0?venueCameraBlocked(local,h):city.cameraBlocked(p,h);
    },
    update(state,night,camera,quality,models){
      city.update(state,night,camera,quality);
      venue(state,night,camera,models,walkerModels);
      transit(state,camera,night);
    }
  };
}
