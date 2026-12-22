import {westRoads} from "./daegu-west-geometry.js";

// Surveyed bridge polylines. Two independent four-lane carriageways
// across the Geumho and the curved shared path above the Nakdong weir.
// Deck levels are a graded fit between the surveyed banks, not bathymetry.
export const spans=[];
const cell=(x,z)=>Math.floor(x/32)*1024+Math.floor(z/32);
const segments=new Map();
for(const road of westRoads){
  if(!road.bridge||!(road.name==="강정보"||road.name==="달구벌대로"&&road.points[0].x<-11000))continue;
  const path=road.name==="강정보",points=road.points,half=road.width/2+(path ? .34:1.55);
  const deck={path,half,points,runs:[]};
  road.deck={half};
  spans.push(deck);
  let total=0;
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(len<.01)continue;
    const s={a,b,dx:dx/len,dz:dz/len,len,start:total,deck};
    deck.runs.push(s);total+=len;
    for(let j=Math.floor((Math.min(a.x,b.x)-half)/32);j<=Math.floor((Math.max(a.x,b.x)+half)/32);j++){
      for(let k=Math.floor((Math.min(a.z,b.z)-half)/32);k<=Math.floor((Math.max(a.z,b.z)+half)/32);k++){
        const id=j*1024+k;
        if(!segments.has(id))segments.set(id,[]);
        segments.get(id).push(s);
      }
    }
  }
  deck.total=total;
  const east=points[0].x>points.at(-1).x;
  deck.level=d=>{
    if(path)return -26;
    const t=east?d/total:1-d/total;
    return -24.5-2*t+1.5*Math.sin(t*Math.PI);
  };
}
export function bridgeLevel(x,z){
  if(x>-11000||x<-12345||z<1600||z>3445)return;
  let best=Infinity,h;
  for(const {a,dx,dz,len,start,deck} of segments.get(cell(x,z))??[]){
    const u=x-a.x,v=z-a.z,t=Math.min(len,Math.max(0,dx*u+dz*v));
    const d=(u-t*dx)**2+(v-t*dz)**2;
    if(d>deck.half**2||d>=best)continue;
    best=d;h=deck.level(t+start);
  }
  return h;
}
