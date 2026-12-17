import {boardingStep} from "./park-boarding.js";
import {isCycling} from "./sejong-bike.js";

// The collision root already follows the centre of the walkable surface.
// Sample either side of that root for the animation, ignoring cliff edges.
export function strideSlope(actor,model,height,floor,now){
  if(!actor.stepping||actor.bus||actor.sport||actor.onBack||isCycling(actor)||
    actor.coast&&actor.coast.mode!=="walk")return 0;
  if(now<model.nextSlopeProbe)return model.strideSlope;
  model.nextSlopeProbe=now+73;
  const heading=actor.heading*Math.PI/180,dx=.24*Math.sin(heading),dy=-.24*Math.cos(heading);
  function probe(sign){
    const point={x:actor.x+sign*dx,y:actor.y+sign*dy,up:actor.up,coast:actor.coast};
    if(actor.parkStair){
      point.parkStair=boardingStep(actor,point);
      if(point.parkStair===false)return floor;
    }
    const h=height(point);
    return Math.abs(h-floor)<=.235?h:floor;
  }
  return model.strideSlope=Math.max(-.48,Math.min(.48,(probe(1)-probe(-1))/.48));
}

// One draw call for the whole trail. Allocate only on the first wet frame.
// Each mesh is anchored in world space at the foot that just hit the ground.
export function footWeather(T,parent){
  const limit=28,steps=Array.from({length:limit},()=>({at:-Infinity}));
  const matrix=new T.Matrix4(),spin=new T.Quaternion(),pose=new T.Euler(),scale=new T.Vector3(),point=new T.Vector3();
  let cursor=0,wet=false,previous=-1,trail=null;
  const shapes={};
  function outline(snow){
    if(!snow)return new T.RingGeometry(.84,1,20);
    const sole=new T.Shape();
    sole.moveTo(-.048,-.075);
    sole.bezierCurveTo(-.043,-.015,-.072,.02,-.065,.083);
    sole.bezierCurveTo(-.059,.148,.061,.148,.065,.083);
    sole.bezierCurveTo(.072,.02,.043,-.015,.048,-.075);
    sole.bezierCurveTo(.04,-.132,-.04,-.132,-.048,-.075);
    return new T.ShapeGeometry(sole,6);
  }
  return function stamps(actor,model,indoors,clock,weather,lightweight){
    const snow=weather.snow>.12,mode=snow?"snow":"rain";
    if(indoors||lightweight||!model||!snow&&weather.rain<=.12){
      if(trail)trail.visible=false;
      previous=-1;wet=false;return;
    }
    if(!wet||mode!==wet){
      shapes[mode]??=outline(snow);
      if(!trail){
        const material=new T.MeshBasicMaterial({transparent:true,depthWrite:false,polygonOffset:true,
          polygonOffsetFactor:-1,polygonOffsetUnits:-1});
        trail=new T.InstancedMesh(shapes[mode],material,limit);
        trail.frustumCulled=false;
        trail.name="눈 발자국 · 빗물 파문";
        parent.add(trail);
      }
      wet=mode;previous=-1;
      trail.geometry=shapes[mode];
      trail.material.color.setHex(snow?0x536578:0xe3f4ff);
      trail.material.opacity=snow?.34:.30;
      for(const item of steps)item.at=-Infinity;
    }
    const foot=model.phase<.5?0:1;
    const active=actor.stepping&&model.stride>.35&&!actor.sport&&!actor.bus&&!actor.onBack&&!isCycling(actor)&&
      (!actor.coast||actor.coast.mode==="walk")&&!(clock-actor.jump<720)&&!actor.parkStair&&Math.abs(model.grade)<.15;
    if(active&&previous!==foot){
      const mark=steps[cursor],leg=model.legs[foot];
      cursor=(cursor+1)%limit;
      leg.end.getWorldPosition(point);
      mark.x=point.x;mark.z=point.z;mark.y=model.group.position.y+.012;
      mark.at=clock;mark.angle=model.group.rotation.y+(foot===0?.08:-.08);
    }
    previous=active?foot:-1;
    let count=0;
    for(const mark of steps){
      const age=(clock-mark.at)/(snow?7800:495);
      if(age<0||age>=1)continue;
      const size=snow?Math.min(1,(1-age)*3):(.045+.19*age)*Math.min(1,(1-age)*5);
      point.set(mark.x,mark.y,mark.z);
      spin.setFromEuler(pose.set(-Math.PI/2,mark.angle,0,"YXZ"));
      scale.set(size,size,1);
      trail.setMatrixAt(count,matrix.compose(point,spin,scale));
      count++;
    }
    trail.visible=count>0;trail.count=count;
    if(count){
      trail.instanceMatrix.needsUpdate=true;
    }
  };
}
