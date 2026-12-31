import * as T from "three";
import {serviceEffects} from "./daegu-service-fx.js";
import {buildHumps} from "./daegu-car-road.js";
import {headlamps} from "./headlamp.js";

export function carEffects(parent,refresh,walkers){
  const humps=buildHumps(T,parent);
  const lights=headlamps(parent,refresh);
  const service=serviceEffects(parent,walkers);
  let eye,quality,best,chosen,last,onboard,high,clock,darkness;
  return {
    begin(camera,tier){
      humps(camera);service.begin(camera,tier);
      eye=camera;quality=tier;chosen=null;onboard=false;best=40*40;
    },
    finish(){
      if(chosen)lights.aim(chosen,clock,darkness,high,quality);
      else lights.off();
      last=chosen;
      service.finish();
    },
    show(car,ride,time,night,local){
      if(!ride)return;
      if(ride.service)service.show(car,ride,time,local);
      // Share one set of projectors. Always respect the occupied cabin,
      // including switch-off. On foot, stick with the nearer driver as
      // two cars pass each other to avoid alternating lights every frame.
      if(local){onboard=true;chosen=null;}
      else if(onboard)return;
      if(!(ride.controls&4||ride.lamps===1||!ride.lamps&&night>.3))return;
      const d2=local?0:eye.distanceToSquared(car.group.position)*(car===last ? .76 : 1);
      if(d2>=best&&!local)return;
      best=d2;chosen=car;clock=time;darkness=night;high=!!(ride.controls&4);
    }
  };
}
