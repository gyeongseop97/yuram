import {mountainZone} from "./palgong.js";
import * as T from "three";
import * as layout from "./daegu-layout.js";
import {avenueLot,parcelBuilding} from "./daegu-boulevard.js";
import {artKit} from "./daegu-art-kit.js";
import {groundDetails,skyline} from "./daegu-art-ground.js";
import {waterside,shores} from "./daegu-art-water.js";
import {spark} from "./daegu-spark.js";
import {aboveCity} from "./daegu-apsan.js";
import {overlooks} from "./daegu-art-overlooks.js";
import {streetside} from "./daegu-art-streets.js";
import {landmark} from "./daegu-art-landmarks.js";
import {cityGrid,surfaceAt,groundAt,inRange} from "./daegu-art-grid.js";
import {walkerFloor,trackWalker} from "./daegu-footing.js";
import {pavementRise} from "./daegu-sidewalk.js";
import {grade} from "./daegu-grade.js";
import {terrainTiles} from "./daegu-art-terrain.js";

function outdoorBenches(origin){
  const point=(x,z)=>({x:origin.x+x,y:origin.y+z});
  return layout.benches.map(b=>{
    const s=Math.sin(b.yaw),c=Math.cos(b.yaw),h=surfaceAt(b.x,b.z);
    return {...point(b.x,b.z),slots:[-.45,.45].map(dx=>{
      const x=b.x+dx*c,z=b.z-dx*s;
      return {...point(x,z),heading:(540-b.yaw*180/Math.PI)%360,top:h+.48,cafeFloor:h,
        approach:point(x+s*.84,z+c*.84)};
    })};
  });
}

const qualityLevels={
  high:{terrain:1040,near:134},
  medium:{terrain:814,near:105},
  low:{terrain:645,near:76}
};

function inside(x,z,{b,c,s},pad){
  if(b.points)return layout.insideParcel(x,z,b,pad);
  const dx=x-b.x,dz=z-b.z;
  return Math.abs(dx*c-dz*s)<b.w*.5+pad&&Math.abs(dx*s+dz*c)<b.d*.5+pad;
}

export function orientShop(b,{c,s},roads){
  let best=Infinity;
  for(const {a,dx,dz,len,width,road} of roads){
    const t=Math.max(0,Math.min(1,((b.x-a.x)*dx+(b.z-a.z)*dz)/(len*len)));
    const x=a.x+dx*t-b.x,z=a.z+dz*t-b.z;
    const u=c*x-s*z,v=s*x+c*z;
    const side=Math.abs(u)-b.w/2,end=Math.abs(v)-b.d/2;
    const score=Math.max(side,end)-width/2+(road.kind==="walk"?-1.5:0);
    if(score<best){best=score;b.front=side>end?(u>0?"e":"w"):(v>0?"s":"n");}
  }
  b.frontDistance=best;
  b.frontResolved=true;
}

// From the tower and cable car the ground beyond the street streaming radius
// is still visible. Use a single relief mesh and a point cloud of road lights,
// derived from the same streets as the player map, on the rides and along the upper ridge.
function panorama(parent,skyline){
  const group=new T.Group();parent.add(group);
  const relief=new T.PlaneGeometry(12000,12000,200,200);
  relief.rotateX(-Math.PI/2);relief.translate(0,0,3000);
  const pos=relief.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setY(i,grade(pos.getX(i),pos.getZ(i))-18);
  relief.computeVertexNormals();
  // Static landscape colour by elevation and slope; no extra texture or draw.
  const shades=new Float32Array(pos.count*3),base=new T.Color(0x819568),rock=new T.Color(0x56787e);
  const shade=new T.Color();
  for(let i=0;i<pos.count;i++){
    const slope=1-relief.attributes.normal.getY(i);
    shade.copy(base).lerp(rock,Math.min(1,Math.max(0,pos.getY(i)*.0028+slope*.62)));
    shade.toArray(shades,i*3);
  }
  relief.setAttribute("color",new T.BufferAttribute(shades,3));
  const hills=new T.Mesh(relief,new T.MeshLambertMaterial({vertexColors:true}));
  group.add(hills);
  const xyz=[],rgb=[],tint=new T.Color();
  for(const road of layout.roads){
    const avenue=road.kind==="street";
    if(!avenue&&road.kind!=="alley")continue;
    const step=avenue?22:49;
    let next=step*.5;
    for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1],b=road.points[i],x=b.x-a.x,z=b.z-a.z,len=Math.hypot(x,z);
      for(;next<len;next+=step){
        const u=a.x+x*next/len,v=a.z+z*next/len;
        if(u>3500||v< -2400)continue;
        const h=grade(u,v);
        xyz.push(u,h+4,v);
        tint.setHex(avenue?0xffca6c:0xcde6ff);
        rgb.push(tint.r,tint.g,tint.b);
      }
      next-=len;
    }
  }
  const points=new T.BufferGeometry();
  points.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  points.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
  const glow=new T.PointsMaterial({size:1.55,sizeAttenuation:false,vertexColors:true,
    blending:T.AdditiveBlending,depthWrite:false,transparent:true});
  group.add(new T.Points(points,glow));
  let shown=false;
  const outside={key:Infinity,lots:[]};
  return (visible,p,range,night)=>{
    group.visible=visible;
    glow.opacity=night*.63;
    if(!visible){
      if(shown)skyline(outside,false);
      shown=false;return;
    }
    if(!shown){
      const fromRidge=p.z>4250&&p.x<0;
      outside.lots=layout.buildings.filter(b=>{
        const d=Math.hypot(b.x-p.x,b.z-p.z);
        return b.h>=(fromRidge?8:16)&&d>range+75&&d<4160;
      });
      skyline(outside,true);shown=true;
    }
  };
}

export function createDaeguScene(outdoors,origin,kit={}){
  const scenery=new T.Group(),district=new T.Group();
  scenery.name="Daegu — outdoor districts";
  scenery.add(district);outdoors.add(scenery);
  const grid=cityGrid(layout),k=artKit(district,kit);
  // Keep the surveyed walls in the collision index. Only the dedicated
  // model draws this parcel, even at skyline distance.
  const parcel=grid.at(spark.x,spark.z);
  parcel.lots=parcel.lots.filter(b=>Math.abs(b.x-spark.x)>.1||Math.abs(b.z-spark.z)>.1);
  const terrain=terrainTiles(scenery,kit),silhouette=skyline(scenery);
  const water=waterside(scenery,layout);
  for(const b of layout.buildings)if(b.kind==="tower")landmark(k,b);
  const updateLift=overlooks(scenery,k,layout.buildings);
  k.flush(1310);
  const eye=new T.Vector3(Infinity,0,0);
  const detailed=new Map(),waiting=[];
  let mode,active=[],viewscape;

  // Evict streets behind the player. The memory budget depends on the view
  // radius, not on how many kilometres were already visited in this session.
  function select(p,quality,traveller){
    const {near,terrain:range}=qualityLevels[quality];
    eye.copy(p);mode=quality;
    const tiles=grid.around(p,range);
    // Prioritise the next road segment within the same bounded resident set.
    const vx=traveller?.vx||0,vz=traveller?.vy||0,lead=Math.min(1.45,82/Math.max(1,Math.hypot(vx,vz)));
    const keep=new Set(tiles);
    for(const tile of tiles){
      const ahead=inRange(tile,p.x+vx*lead,p.z+vz*lead);
      tile.prefetch=Math.min(tile.distance,ahead+28**2);
    }
    for(const tile of active){
      if(!keep.has(tile))silhouette(tile,false);
      if(!keep.has(tile)||tile.prefetch>(near+44)**2){
        if(detailed.has(tile)){k.release(detailed.get(tile));detailed.delete(tile);}
      }
    }
    active=tiles;
    terrain.plan(tiles,quality);
    waiting.length=0;
    for(const tile of tiles){
      if(detailed.has(tile))continue;
      if(tile.prefetch<=near**2)waiting.push(tile);
    }
    waiting.sort((a,b)=>a.prefetch-b.prefetch);
  }

  function populate(){
    const stop=performance.now()+2.6;
    while(waiting.length){
      const tile=waiting[0];
      if(!terrain.ready(tile)||(tile.distance>16**2&&performance.now()>=stop))break;
      waiting.shift();
      groundDetails(k,tile);
      shores(k,tile,layout.places.suseong);
      const limit=mode==="high"&&Math.abs(tile.x)<490&&Math.abs(tile.z)<485?19:9;
      let count=0;
      for(const b of tile.lots){
        if(landmark(k,b))continue;
        if(b.points){parcelBuilding(k,b,grid,mode);continue;}
        const anonymous=!b.district&&b.yaw!=null;
        if(anonymous&&avenueLot(k,b,grid,mode))continue;
        const compact=anonymous&&(!b.name||b.kind==="block"||++count>limit);
        if(anonymous&&!b.frontResolved){
          // Select the entrance nearest a street edge in the building's frame.
          const wall=tile.walls.find(w=>w.b===b);
          if(wall)orientShop(b,wall,tile.roads);
        }
        streetside(k,b,compact);
      }
      const list=k.flush();
      detailed.set(tile,list);silhouette(tile,false);
    }
  }

  return {
    benches:outdoorBenches(origin),
    surface(world){
      const x=world.x-origin.x,z=world.y-origin.y;
      for(const wall of grid.at(x,z).walls){
        const b=wall.b;
        if(b.kind==="pavilion"&&inside(x,z,wall,.11))return surfaceAt(b.x,b.z)+.323;
      }
      const h=walkerFloor(x,z,world.daeguRide?.h);
      return h+pavementRise(x,z,h)+.005;
    },
    // 발밑 바닥의 종류(풀·돌·아스팔트·나무). 물 위는 null.
    feel(world){
      const x=world.x-origin.x,z=world.y-origin.y;
      return terrain.feel(grid.at(x,z),x,z);
    },
    cameraBlocked(world,y){
      const x=world.x-origin.x,z=world.y-origin.y;
      let floor=surfaceAt(x,z);
      if(x< -11000&&x> -11360&&z>1600&&z<1770&&y<floor-1.35)floor=groundAt(x,z);
      if(y<floor+pavementRise(x,z,floor)+.06)return true;
      for(const wall of grid.at(x,z).walls){
        const b=wall.b;
        if(b.kind==="venue"||!inside(x,z,wall,.34))continue;
        const h=y-surfaceAt(b.x,b.z);
        if(h>b.h+.18||b.kind==="pavilion"&&h<3.25)continue;
        if(b.kind==="tower"&&h>7&&h<94&&Math.hypot(x-b.x,z-b.z)>6.4)continue;
        return true;
      }
      return false;
    },
    entryReady(){return true;},
    update(state,night,camera,quality="high",indoors=false){
      if(state.me)trackWalker(state.me.x-origin.x,state.me.y-origin.y,state.me.daeguRide?.h);
      scenery.visible=!indoors&&!mountainZone(camera.position.x,camera.position.z)&&camera.position.z>layout.bounds.minZ-480;
      const ride=state.me?.daeguRide?.kind;
      const airborne=ride==="tower"||ride==="cable"||aboveCity(camera.position.x,camera.position.z);
      if(airborne&&!viewscape)viewscape=panorama(scenery,silhouette);
      viewscape?.(airborne,camera.position,qualityLevels[quality]?.terrain??1040,night);
      if(!scenery.visible)return;
      const level=qualityLevels[quality]?quality:"high";
      const seconds=((state.clock??Date.now())/1000)%14400;
      const p=camera.position;
      if(mode!==level||(eye.x-p.x)**2+(eye.z-p.z)**2>17**2)select(p,level,state.me);
      terrain.update(seconds,night,state,p,level);silhouette.update(night);populate();
      // Do not expose any skyline before the hillside beneath it is drawn.
      for(const tile of active)if(!detailed.has(tile)&&terrain.ready(tile))silhouette(tile,true);
      updateLift(state,camera);water(seconds,night,camera,level);
      k.update(camera,level,night);
    }
  };
}
