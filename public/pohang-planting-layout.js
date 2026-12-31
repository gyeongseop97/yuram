import {sandEdge,cycleX,upperRoadEdge} from "./pohang-beach-profile.js";

export function beachSection(z){
 const end=sandEdge(z),red=Math.min(cycleX(z),end-2.4);
 return {end,red,start:Math.min(upperRoadEdge(z),red-2.6)};
}

// Surveyed offsets from the promenade section. The road bends in towards the
// cycleway at Duho and the south beach stop needs a clear boarding platform.
// Share these positions with walking without building the render-time kerb mesh.
const offsets=new Map([
 [-750,1.1],[-650,.4],[-622,.6],[-334,.25],[-302,.4],[-270,.4],[-238,.4],[-206,.25],[242,.3]
]);
export const pitWidth=2.42;
export const promenadeTrees=[];
const bySlot=[];
for(let slot=-750;slot<268;slot+=32){
 // The first wide plaza beyond the pier accommodates the displaced north tree.
 const z=slot===-654?-650:slot===-142?-150:slot;
 if(Math.abs(z+179)<8||Math.abs(z+86)<24||Math.abs(z+126)<8)continue;
 const {end,red,start}=beachSection(z);
 const centre=red-start>5.1?(start+red-1.5)*.5:end-red>8.5?red+4.25:null;
 if(centre===null)continue;
 const x=centre+(offsets.get(z)??0);
 const site={x,z,lampX:(slot+814)%96===0?x+1.27:null};
 promenadeTrees.push(site);
 bySlot[(slot+750)/32]=site;
}

export function promenadeObstacle({x,z}){
 // Each adjustment stays within its 32 m slot. The tree grate is flush.
 const site=bySlot[Math.round((z+750)/32)];
 if(!site||Math.abs(z-site.z)>.4)return false;
 const dz=z-site.z;
 return (x-site.x)**2+dz*dz<.4**2||site.lampX!=null&&(x-site.lampX)**2+dz*dz<.2**2;
}
