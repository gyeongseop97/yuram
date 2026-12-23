import {westRoads} from "./daegu-west-geometry.js";
import {weirHalf,weirY,lookoutLevel} from "./daegu-weir.js";
import {gangchangWidth} from "./daegu-carriageways.js";

// Surveyed bridge polylines. Two independent five-lane carriageways
// across the Geumho and the curved shared path above the Nakdong weir.
// Deck levels are a graded fit between the surveyed banks, not bathymetry.
export const spans=[];
// Each end of BOTH carriageways is a junction, not a bridge parapet.
// Clear the outside lane and the turning arc of a car from the side road.
export const gangchangSetback=gangchangWidth/2+6.5;
export const gangchangKerb=gangchangWidth/2+.13,gangchangStep=.15;
export const gangchangRamp=(d,total)=>Math.max(0,Math.min(1,(Math.min(d,total-d)-gangchangSetback)/2.2));
// Shared mitres keep both the continuous parapet and the individual
// safety fence panels on the outside edge, even in the bend at Dasa.
export function gangchangSections({runs,total,level},spacing){
  const sections=[];
  for(let i=0;i<runs.length;i++){
    const r=runs[i],prev=runs[i-1]??r,next=runs[i+1]??r;
    const cuts=[r.start,r.start+r.len];
    for(const d of [gangchangSetback,total-gangchangSetback])if(d>r.start&&d<r.start+r.len)cuts.splice(1,0,d);
    cuts.sort((a,b)=>a-b);
    for(let k=1;k<cuts.length;k++){
      const start=cuts[k-1],end=cuts[k],n=Math.ceil((end-start)/spacing);
      for(let j=sections.length?1:0;j<=n;j++){
        const d=j===n?end:start+(end-start)*j/n,y=level(d);
        const a=j===0?prev:r,b=d===r.start+r.len?next:r,t=1+a.dx*b.dx+a.dz*b.dz;
        const nx=-(a.dz+b.dz)/t,nz=(a.dx+b.dx)/t;
        const px=r.a.x+r.dx*(d-r.start),pz=r.a.z+r.dz*(d-r.start);
        sections.push({d,at:(x,h)=>[px+nx*x,y+h,pz+nz*x]});
      }
    }
  }
  return sections;
}
const cell=(x,z)=>Math.floor(x/32)*1024+Math.floor(z/32);
const segments=new Map();
// OSM splits Ureukgyo where it leaves the water, well before the
// Goryeong abutment. Render the two ways as a single continuous deck.
const exit=westRoads.find(r=>r.bridge&&r.points[0].x===-12333.9&&r.points[0].z===3428.8);
for(const road of westRoads){
  if(!road.bridge||!(road.name==="강정보"||road.name==="달구벌대로"&&road.points[0].x<-11000))continue;
  const path=road.name==="강정보",half=path?weirHalf:gangchangWidth/2+1.55;
  const points=path&&exit?road.points.concat(exit.points.slice(1)):road.points;
  const deck={path,half,points,runs:[]};
  road.deck={half};
  if(path&&exit)exit.deck=road.deck;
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
    if(path)return weirY;
    // Across both junctions the transverse roads run level on the bank.
    const t=Math.max(0,Math.min(1,((east?d:total-d)-gangchangSetback)/(total-2*gangchangSetback)));
    return -15.5-2*t+.65*Math.sin(t*Math.PI);
  };
}
export function bridgeLevel(x,z){
  if(x>-11000||x<-12532||z<1600||z>3600)return;
  let best=Infinity,h;
  for(const {a,dx,dz,len,start,deck} of segments.get(cell(x,z))??[]){
    const u=x-a.x,v=z-a.z,t=Math.min(len,Math.max(0,dx*u+dz*v));
    const d=(u-t*dx)**2+(v-t*dz)**2;
    if(d>deck.half**2||d>=best)continue;
    best=d;h=deck.level(t+start);
  }
  return h??lookoutLevel(x,z);
}

// The collision grade of a vehicle stays at deck height. Raise the feet
// and tyres independently, over the same short ramps as the paving mesh.
export function gangchangRise(x,z){
  const nearby=segments.get(cell(x,z));
  if(!nearby)return 0;
  let best=Infinity,h=0;
  for(const {a,dx,dz,len,start,deck} of nearby){
    if(deck.path)continue;
    const u=x-a.x,v=z-a.z,t=Math.min(len,Math.max(0,dx*u+dz*v));
    const d=(u-t*dx)**2+(v-t*dz)**2;
    if(d>deck.half**2||d>=best)continue;
    best=d;
    const lip=Math.max(0,Math.min(1,(Math.sqrt(d)-gangchangKerb+.04)/.09));
    h=gangchangStep*gangchangRamp(t+start,deck.total)*lip;
  }
  return h;
}
