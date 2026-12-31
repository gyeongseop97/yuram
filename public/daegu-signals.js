import {roads,daeguWalkable} from "./daegu-layout.js";
import {lanePlan,laneGeometry,seongseoSidewalk} from "./daegu-lanes.js";
import {createDaeguRoadClearance} from "./daegu-road-clearance.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {roadHeight} from "./daegu-overpass.js";

// Keep the signal faces above the original stop bar. Move only the foot
// of the mast along the pavement or away from the kerb at skew junctions.
// Try close neighbours first, then wider bays at divided intersections.
const bays=[];
for(let along=-12;along<=12;along+=.5)for(let out=0;out<=12;out+=.5){
  if(Math.max(Math.abs(along),out)>4&&(along%1||out%1))continue;
  bays.push({along,out,d2:along*along+out*out});
}
bays.sort((a,b)=>a.d2-b.d2);
function post(h,x,z,side,walk){
  const lanes=createDaeguRoadClearance(roads),r=walk?.42:.36;
  for(const {along,out,d2} of bays){
    // A far-away pedestrian lamp could look like another crossing's light.
    if(walk&&d2>25)return null;
    const X=x+along*h.ux-out*side*h.uz,Z=z+along*h.uz+out*side*h.ux;
    if(!lanes.isClear(X,Z,r,{ignore:road=>{
      const rise=roadHeight(X,Z,null,road)-surfaceAt(X,Z);
      return rise< -4||rise>(walk?3.65:7.57);
    }}))continue;
    if(d2&&!daeguWalkable({x:X,z:Z}))continue;
    return {x:X,z:Z,along,out};
  }
}
const pedestrianPosts=new WeakMap();
export function walkPosts(h){
  if(!pedestrianPosts.has(h)){
    const sites=[];
    for(const side of [-1,1]){
      const d=(h.zebra.half+1.02)*side;
      const p=post(h,h.zebra.x-d*h.uz-1.56*h.ux,h.zebra.z+d*h.ux-1.56*h.uz,side,true);
      if(p)sites.push({...p,side});
      else{
        // On a skew crossing with no free pavement, use the existing signal arm.
        const t=side>0?.21:.62,reach=t*(h.offset+.78),back=t*h.along;
        sites.push({x:h.x+h.uz*reach-h.ux*back,z:h.z-h.ux*reach-h.uz*back,side,suspended:true});
      }
    }
    pedestrianPosts.set(h,sites);
  }
  return pedestrianPosts.get(h);
}

// Use the painted stop bars, including reverse-only carriageways, as
// ground truth. A divided intersection may span several road graph nodes.
const cell=x=>Math.floor(x/80),key=(i,j)=>i*4096+j;
let tiles;
function build(){
  const groups=[],index=new Map();
  let serial=0;
  for(const road of roads){
    const plan=lanePlan(road);
    if(!plan||(!road.dasaApproach&&!["primary","secondary","tertiary"].includes(plan.highway))||plan.layer!==0||road.bridge)continue;
    const {width,laneWidth,count,forward}=plan;
    for(const {p,node,sign,crosswalk} of laneGeometry(road).stops){
      const lanes=sign>0?forward:count-forward;
      if(!lanes)continue;
      const ux=p.dx*sign,uz=p.dz*sign,half=width/2,approach=laneWidth*lanes;
      let group=groups.find(g=>(g.x-node.x)**2+(g.z-node.z)**2<32**2);
      if(!group){
        group={x:node.x,z:node.z,heads:[],offset:Math.abs(Math.round(node.x*271+node.z*467))%40000};
        groups.push(group);
      }
      const broadWalk=seongseoSidewalk(road,p,width)>3;
      const right=half+(road.dasaApproach?1.22:broadWalk?2.45:.45),mid=half-approach/2;
      // On divided avenues the far kerb can already be the next crossing.
      const pole=road.dasaApproach?-3.6:broadWalk?-1.85:1.55;
      const zebra=crosswalk?{x:p.x,z:p.z,half,serial:serial++}:null;
      const head={zebra,x:p.x+ux*pole-uz*right,z:p.z+uz*pole+ux*right,ux,uz,
        stopX:p.x-ux*3.06-uz*mid,stopZ:p.z-uz*3.06+ux*mid,
        width:approach,offset:right-mid,phase:group.offset,road};
      if(group.heads.some(h=>h.ux*ux+h.uz*uz>.965&&Math.hypot(h.x-head.x,h.z-head.z)<12))continue;
      group.heads.push(head);
    }
  }
  for(const group of groups){
    const list=group.heads;
    if(list.length<2)continue;
    const axis=list.reduce((a,b)=>a.width>b.width?a:b);
    const cross=h=>Math.abs(axis.ux*h.uz-axis.uz*h.ux)>.68;
    if(!list.some(cross))continue;
    for(const h of list){
      if(cross(h))h.phase+=20000;
      const p=post(h,h.x,h.z,1,false);
      if(!p)continue;
      h.x=p.x;h.z=p.z;h.offset+=p.out;h.along=p.along;
      const k=key(cell(h.x),cell(h.z));
      if(!index.has(k))index.set(k,[]);
      index.get(k).push(h);
    }
  }
  return index;
}
// Synthetic shared clock. Each approach has 15 s green, 3 s amber,
// then 2 s all red before the other direction receives green.
export function signalColor(head,time){
  const phase=(time+head.phase)%40000;
  return phase<15000?"green":phase<18000?"amber":"red";
}
export function nearbySignals(x,z,radius,out){
  tiles??=build();out.length=0;
  for(let i=cell(x-radius);i<=cell(x+radius);i++)for(let j=cell(z-radius);j<=cell(z+radius);j++){
    const bucket=tiles.get(key(i,j));
    if(bucket)for(const h of bucket)if((x-h.x)**2+(z-h.z)**2<=radius*radius)out.push(h);
  }
  return out;
}
const scratch=[];
export function signalAhead(v,time){
  if(v.edge?.layer)return Infinity;
  const ux=v.ux,uz=v.uz,speed=v.speed;
  let room=Infinity;
  for(const head of nearbySignals(v.x,v.z,76,scratch)){
    if(ux*head.ux+uz*head.uz<.84)continue;
    const dx=head.stopX-v.x,dz=head.stopZ-v.z;
    const d=dx*head.ux+dz*head.uz-(v.car.spec.length/2+.38);
    if(d<-.45||d>55||d>=room)continue;
    if(Math.abs(dx*head.uz-dz*head.ux)>head.width*.5+.22)continue;
    const light=signalColor(head,time);
    if(light==="green"||light==="amber"&&speed>1&&d<speed*.42+speed*speed/10)continue;
    room=Math.max(0,d);
  }
  return room;
}
