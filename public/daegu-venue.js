// Each upstairs floor gets a distinct place in the shared room. The network
// can reuse x/y, collision, seats and avatar poses, including a reconnect.
import {daeguPoint,localDaegu} from "./region-coordinates.js";
import {places} from "./daegu-sites.js";

export const venueX=13;
export const levels=[
  {z:20,title:"네컷사진 · 옷장",label:"1F",hue:"#65e3de"},
  {z:-4800,title:"귤빛 카페",label:"2F",hue:"#ffb66b"},
  {z:-4850,title:"별밤 노래방",label:"3F",hue:"#90a8ff"},
  {z:-4900,title:"리듬 클럽",label:"4F",hue:"#fb89ad"},
  {z:-4950,title:"루프톱 정원",label:"RF",hue:"#91db94"},
  {z:-5000,title:"펄스 클럽",separate:true,hue:"#5af4ec"}
];
export const pulseFloor=levels.findIndex(l=>l.separate);
export const pulseDoor=places.club;
export const pulseArrival={x:0,z:6.95,heading:0};
const atPulseDoor=p=>Math.hypot(p.x-pulseDoor.x,p.z-pulseDoor.z)<2.45;
// An ordinary visit returns to the exact point of entry. A reconnect inside
// the club has no saved doorstep and uses the mapped entrance instead.
export function pulseStreet(p){
  const at=p&&atPulseDoor(p)?p:pulseDoor;
  return {...daeguPoint(at),heading:((pulseDoor.heading??0)+180)%360};
}
export const venuePosition=(level,x,z,heading=0)=>({
  ...daeguPoint({x:venueX+x,z:levels[level].z+z}),heading
});
export const clubBar={x:-5.24,z:8.52};
export const venueCounters=[
  {...venuePosition(1,-3,-5.8),name:"귤빛 카페",kind:"coffee",stock:["coffee","cake","yakgwa"],actionLabel:"카페 메뉴"},
  ...[3,pulseFloor].map(n=>({...venuePosition(n,clubBar.x,clubBar.z-1.59,180),name:levels[n].title+" · 바",kind:"highball",
    stock:["highball","beer","wine","fruitWine","icedAmericano","sikhye"],actionLabel:"바에서 주문"}))
];
export const booth={x:-3.6,z:-5.9};
export const cafeTables=[[-7,0],[-1,.35],[4,-2.2],[-6,5.9],[3,5.6]];
export const venueBenches=cafeTables.map(([x,z])=>({
  ...venuePosition(1,x,z),
  slots:[-1,1].map(side=>({
    ...venuePosition(1,x,z+side*1.18,side>0?0:180),
    approach:venuePosition(1,x+1.16,z+side*1.18),cafeFloor:.04,top:.50
  }))
}));
export function venueFloor(p){
  if(!p||Math.abs(p.x-venueX)>11)return -1;
  if(Math.abs(p.z-20)<=11)return 0;
  if(p.z<levels.at(-1).z-11||p.z>levels[1].z+11)return -1;
  const n=1+Math.round((levels[1].z-p.z)/50);
  return levels[n]&&Math.abs(levels[n].z-p.z)<=11?n:-1;
}
export function venueLocal(p){
  const n=venueFloor(p);
  return n<0?null:{n,x:p.x-venueX,z:p.z-levels[n].z};
}
const box=(x,z,a,b,w,d)=>Math.abs(x-a)<w*.5&&Math.abs(z-b)<d*.5;
const outerWall=(n,x,z)=>Math.abs(z)>10.55||x>10.55||x< -10.55&&(n!==0||Math.abs(z)>1.78);
function obstructed(n,x,z){
  if((n===3||n===pulseFloor)&&Math.abs(x-clubBar.x)<2.63&&z>clubBar.z-.77)return true;
  if((n===3||n===pulseFloor)&&Math.abs(x-(n===3?-2.2:0))<1.48&&z< -7.3&&z> -8.38)return true;
  if(outerWall(n,x,z))return true;
  if(n===pulseFloor){
    const u=Math.abs(x);
    return box(x,z,0,9.95,3.78,2.51)||box(x,z,0,-6.6,6.42,2.33)||
      box(u,z,5.61,-8.84,1.99,2.29)||box(u,z,8.95,1.46,2.33,12.27)||
      [-2.55,1.45,5.45].some(v=>Math.hypot(u-6.52,z-v)<.98);
  }
  // Central lift and return fire door. Keep a clear two-metre aisle.
  if(box(x,z,0,9.95,3.65,2.5)||n>0&&box(x,z,9,-9.9,3.45,2.38))return true;
  if(n<4){
    if(box(x,z,7,.52,.62,8.82)||box(x,z,9,-3.74,3.64,.6))return true;
  }
  if(n===0)return box(x,z,-3.6,-9.4,8.7,2.9)||box(x,z,-7.76,-6.32,.72,5.8)
    ||box(x,z,.56,-6.32,.72,5.8)||box(x,z,-5.55,8.25,6.52,2.23)
    ||box(x,z,3.9,3.9,2.9,2.9)||box(x,z,4.4,-6,2.4,5.6);
  if(n===1)return box(x,z,-3,-8.85,10,4.3)||
    cafeTables.some(([a,b])=>Math.hypot(x-a,z-b)<1||box(x,z,a,b,1.08,3.35));
  if(n===2||n===3)return box(x,z,-2.2,-9.6,14.8,2.5)||
    n===3&&box(x,z,-2.2,-6.7,6.1,2.22)||
    box(x,z,-8.9,2.98,2,9)||box(x,z,4.78,2.98,2,9)||
    box(x,z,-6,3.15,1.79,4.89)||box(x,z,2,3.15,1.79,4.89);
  return box(x,z,-7.75,4,2.6,8.12)||box(x,z,-2.7,4.8,2.8,1.87)||
    box(x,z,4.9,2.86,2.6,8.05)||box(x,z,-1,-9.1,8.88,1.32);
}
export function venueWalkable(p){
  const local=venueLocal(p);
  return !!local&&!obstructed(local.n,local.x,local.z);
}
export function venueHeight(p){
  const a=venueLocal(p);
  if(!a)return 0;
  if(a.n<4&&a.x>7&&a.z> -3.85&&a.z<4.8)
    return .04+Math.min(2.28,(4.8-a.z)*2.28/6);
  if(a.n===2&&box(a.x,a.z,-2,-6.52,13.8,4.8))return .215;
  return .04;
}
export function venueCameraBlocked(p,y){
  const a=venueLocal(p);
  if(!a)return false;
  const {x,z,n}=a;
  if(n!==4&&y>4.38)return true;
  if(n===pulseFloor){
    if(outerWall(n,x,z)||box(x,z,0,9.95,3.78,2.51))return true;
    if(box(Math.abs(x),z,5.61,-8.84,1.99,2.29)&&y<3.64)return true;
    if(box(x,z,0,-6.6,6.42,2.33)&&y<1.46)return true;
    return y<1.18&&obstructed(n,x,z);
  }
  if(box(x,z,0,9.95,3.65,2.5)&&y<3.72||n>0&&box(x,z,9,-9.9,3.45,2.38)&&y<3.46)return true;
  if(n===4&&y>1.32)return false;
  if(n<4&&box(x,z,9,-3.74,3.64,.6))return true;
  if(n===0&&y<2.81&&box(x,z,3.82,3.82,1.98,.72))return true;
  if((n===2||n===3)&&box(x,z,-2.2,-9.6,14.8,2.55))return true;
  if(n===3&&y<1.81&&box(x,z,-2.2,-6.7,6.1,2.22))return true;
  if(outerWall(n,x,z))return true;
  if(x>6.76&&n<4&&box(x,z,7,.52,.52,8.85)&&y<2.92)return true;
  if(n===0&&z< -3.4&&z> -9.5&&(Math.abs(x+7.76)<.26||Math.abs(x-.56)<.26))return true;
  if(n===0&&z< -8.05&&x> -8&&x<.6)return true;
  return y<1.27&&obstructed(n,x,z);
}
export function venueActions(p){
  const a=venueLocal(p);
  if(!a&&atPulseDoor(p))return ["pulseEnter"];
  if(!a)return Math.abs(p.z-levels[0].z)<1.8&&p.x>=venueX-14.2&&p.x<venueX-11?["enter"]:[];
  const {n,x,z}=a,near=(u,v,r)=>Math.hypot(x-u,z-v)<r;
  if(n===pulseFloor){
    if(near(0,9,3.04))return ["pulseExit"];
    if(Math.abs(x)<3.56&&z< -3.26&&z> -9.95)return ["dj","dance"];
    return Math.abs(x)<7.82&&z<7.1?["dance"]:[];
  }
  if(n<4&&x>7.1&&z< -1.14&&z> -3.75)return ["up"];
  if(n>0&&x>7.2&&z< -5.66)return ["down"];
  if(near(0,9,3.18))return ["lift"];
  if(n===0){
    if(x< -7.28&&Math.abs(z)<2)return ["exit"];
    if(near(booth.x,booth.z,3.32)&&x<.3)return ["photo"];
    if(near(-5.55,7.15,3.8)||near(4.4,-6,3.5)||near(3.9,3.9,2.15))return ["closet"];
  }
  if(n===2&&x<5.1&&x> -9.1&&z<.2)return ["sing","tambourine"];
  if(n===3&&x<4.25&&x> -8.12&&z<6.3)return ["dance","dj"];
  if(n===4&&x<3.6&&x> -6.9&&z< -4)return ["lookout"];
  return [];
}
export function stagePerformers(state,n){
  if(n!==2&&n!==3&&n!==pulseFloor)return [];
  const performers=[];
  for(const actor of [state.me,...(state.peers??[])]){
    const event=actor?.daeguShow;
    if(!event||!Number.isFinite(event.at)||!Number.isInteger(event.track)||event.track<0||event.track>2)continue;
    const age=state.clock-event.at;
    if(age<0||age>(event.mode==="tambourine"?2000:30000))continue;
    if(n===2?!["sing","tambourine"].includes(event.mode):event.mode!=="dj")continue;
    // A 22 m distance check alone lets performances leak across doorways.
    if(Math.abs(actor.y-state.me.y)>22||Math.abs(actor.x-state.me.x)>22||
       venueFloor(localDaegu(actor))!==n)continue;
    performers.push({actor,event,age});
    const sinceShake=state.clock-event.shake;
    if(event.mode==="sing"&&sinceShake>=0&&sinceShake<=2000)
      performers.push({actor,event:{mode:"tambourine",at:event.shake,track:0},age:sinceShake,duet:true});
  }
  return performers.sort((a,b)=>a.age-b.age||String(a.actor.id).localeCompare(String(b.actor.id)));
}
