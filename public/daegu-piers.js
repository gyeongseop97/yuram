import {roads,daeguWalkable} from "./daegu-layout.js";
import {laneGeometry} from "./daegu-lanes.js";
import {createDaeguRoadClearance} from "./daegu-road-clearance.js";
import {railStations,railTrack,railLength,marks,streetStops} from "./daegu-railway.js";
import {surfaceAt} from "./daegu-art-grid.js";

// All distances are in metres. Test the full bounding circle of the widest
// part at street level, including its plinth. Also leave the kerb landings
// of painted zebra crossings clear, even on an otherwise usable median.
const all={accept:()=>true};
let index;
function open(x,z,r){
  index??=createDaeguRoadClearance(roads);
  if(!index.isClear(x,z,r+.38,all))return false;
  return index.isClear(x,z,r+2.3,{accept:road=>road.kind==="street"&&laneGeometry(road).stops.some(({p})=>
    Math.abs((x-p.x)*p.dx+(z-p.z)*p.dz)<1.6+r)});
}
const entrances=railStations.flatMap(p=>p.entrances).concat(streetStops);
function leg(p,u,r){
  const x=p.x+u*p.c,z=p.z-u*p.s;
  if(!open(x,z,r)||!daeguWalkable({x,z}))return;
  if(entrances.some(e=>(e.x-x)**2+(e.z-z)**2<(r+2.45)**2))return;
  for(const a of [-1,1])for(const b of [-1,1]){
    const dx=a*(p.station?1.06:.78),dz=b*(p.station?1.29:.87);
    if(!daeguWalkable({x:x+p.c*dx+p.s*dz,z:z-p.s*dx+p.c*dz}))return;
  }
  const base=surfaceAt(x,z)-.48;
  if(base>p.top-6)return;
  return {x,z,u,base};
}

// Prefer an existing island under the guideway. If it is too narrow, try
// the next bay along the track, then a pair of columns outside the lanes.
// When a junction fills the entire cross section, span it without a post.
function bent(frames,r,half,extended=false){
  for(const paired of extended?[false]:[false,true])for(const p of frames){
    const legs=[];
    if(paired){
      for(const side of [-1,1]){
        for(let i=5.5;i<=25;i+=.5){
          const q=leg(p,side*i,r);
          if(q){legs.push(q);break;}
        }
      }
    }else for(let n=extended?51:0;n<=(extended?60:50);n+=extended?1:5){
      const i=n/10;
      const q=leg(p,i,r)||(i>0&&leg(p,-i,r));
      if(q){legs.push(q);break;}
    }
    if(legs.length!==(paired?2:1))continue;
    const left=Math.min(-half,legs[0].u-r),right=Math.max(half,legs.at(-1).u+r);
    if(p.station?.entrances.some(e=>Math.abs(e.v-p.v)<3&&e.u+2.19>left-1.7&&e.u+2.19<right+1.7))continue;
    const width=right-left,depth=Math.min(1.52,.65+width*.021);
    return {...p,legs,width,depth,mid:(left+right)/2};
  }
}

export function guidewayPiers(){
  const piers=[];
  for(let target=8;target<railLength;target+=26){
    const frames=[];
    for(const offset of [0,-2,2,-4,4,-6,6,-8,8]){
      const d=target+offset;
      if(d<0||d>railLength||marks.some(m=>Math.abs(d-m)<28))continue;
      const p=railTrack(d,-1),yaw=-p.heading*Math.PI/180,c=Math.cos(yaw),s=Math.sin(yaw);
      frames.push({x:p.x+2.19*c,z:p.z-2.19*s,c,s,yaw,d,top:p.h-1.7});
    }
    let pier=bent(frames,1.18,3.15);
    // A missed bay at Daebong Bridge leaves only a narrow strip between
    // the widened third lane and the water. Try a longer single cap in
    // 10 cm steps only when the normal and portal supports both failed.
    if(!pier&&piers.length&&target-piers.at(-1).d>44) pier=bent(frames,1.18,3.15,true);
    if(pier)piers.push(pier);
  }
  return piers;
}

export function stationPiers(station){
  const {x,z,c,s,h}=station,piers=[];
  if(!station.entrances.length){
    // Namsan has a ground-level hall. Keep its slim edge columns beside
    // the walking route and the last pair back from Myeongdeok-ro.
    for(const u of [-8.55,4.17])for(const v of [-24,-11,0,11,21]){
      const p={x:x+c*u+s*v,z:z-s*u+c*v};
      if(open(p.x,p.z,.43))piers.push({u,v,...p,base:surfaceAt(p.x,p.z)-.38,top:h-2.6});
    }
    return piers;
  }
  for(let i=-2;i<=2;i++){
    const frames=[0,-1.5,1.5,-3,3,-4,4].map(t=>{
      const v=i*10.302+t;
      return {x:x-2.19*c+s*v,z:z+2.19*s+c*v,c,s,v,station,top:h-6.34};
    });
    const pier=bent(frames,1.68,6.3);
    if(pier)piers.push(pier);
  }
  return piers;
}

// Chainage along the deck keeps a pair together when a pier needs to move
// up- or downstream. Only the supported way is exempt. Paths running under
// it, adjoining slip roads and the opposite carriageway are still checked.
function bridgePiers(points,spacing,offsets,radius){
  index??=createDaeguRoadClearance(roads);
  const options={accept:r=>r.points!==points},runs=[],piers=[];
  let total=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(len<.01)continue;
    runs.push({a,dx:dx/len,dz:dz/len,start:total,len});
    total+=len;
  }
  const count=Math.round(total/spacing);
  for(let i=0;i<count;i++){
    const target=(i+.5)*total/count;
    for(const step of [0,-2,2,-4,4,-6,6,-8,8,-10,10,-12,12,-14,14]){
      const d=target+step;
      if(d<7||d>total-7||d-(piers.at(-1)?.d??-spacing)<spacing*.6)continue;
      const {a,dx,dz,start}=runs.find(r=>d<=r.start+r.len);
      const x=a.x+(d-start)*dx,z=a.z+(d-start)*dz;
      const legs=offsets.map(u=>({x:x-dz*u,z:z+dx*u,u}));
      if(!legs.every(q=>index.isClear(q.x,q.z,radius+.45,options)))continue;
      piers.push({d,x,z,yaw:Math.atan2(dx,dz),legs});
      break;
    }
  }
  return piers;
}
export const gangchangPiers=deck=>bridgePiers(deck.points,29,[-deck.half*.46,deck.half*.46],1.25);
export function ringPiers(){
  return roads.filter(r=>r.bridge&&r.name==="대구외곽순환고속도로"&&r.points[0].z>2500)
    .flatMap(road=>bridgePiers(road.points,44,[0],2.05).map(p=>({...p,road})));
}
