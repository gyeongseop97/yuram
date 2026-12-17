import {cableBase,cableTop} from "./daegu-sites.js";

// OSM 370388762 / 370388761 (terminals), 5750035998 (Bipasan lookout).
// The trail follows the ridge, including the turn by the footbridge.
export const lookout={x:-1443.3,z:4881.6};
export const ridge=[
  [-1473,5174.1],[-1478.7,5176],[-1481,5168],[-1476,5161.8],[-1478.1,5135.5],
  [-1477.9,5123.9],[-1479,5118.7],[-1480.5,5111],[-1479.8,5098.6],
  [-1483.1,5082.4],[-1480.8,5066.2],[-1466.1,5043.7],[-1457.6,5016.4],
  [-1452.1,4991.4],[-1442.4,4958],[-1448,4928.2],[-1444.2,4913.3],
  [-1445.1,4904],[-1444.8,4892.1],[-1441.1,4882.6],[-1443.3,4881.6]
].map(([x,z])=>({x,z}));
const dx=cableTop.x-cableBase.x,dz=cableTop.z-cableBase.z;
export const run=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz);
const s=dx/run,c=dz/run;
export const bearing=(540-yaw*180/Math.PI)%360;
// u to the passenger's right, v towards the mountain.
export const offset=(p,u,v)=>({x:p.x-c*u+s*v,z:p.z+s*u+c*v});
export const local=(p,x,z)=>({u:-(x-p.x)*c+(z-p.z)*s,v:(x-p.x)*s+(z-p.z)*c});
export const aboveCity=(x,z)=>x> -1600&&x< -1315&&z>4740&&z<5330;
export function clearRidge(x,z){
  if(!aboveCity(x,z))return false;
  if(Math.abs(x-cableTop.x)<18&&Math.abs(z-cableTop.z)<17)return true;
  if(Math.abs(x-lookout.x)<21&&z<lookout.z+13)return true;
  for(let i=1;i<ridge.length;i++){
    const a=ridge[i-1],b=ridge[i];
    if(z>Math.max(a.z,b.z)+5||z<Math.min(a.z,b.z)-5)continue;
    const dx=b.x-a.x,dz=b.z-a.z;
    const f=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)));
    if((x-a.x-f*dx)**2+(z-a.z-f*dz)**2<20)return true;
  }
  return false;
}
export function apsanBarrier(x,z){
  const p=Math.abs(x-cableTop.x)<11&&Math.abs(z-cableTop.z)<11?cableTop:
    Math.abs(x-cableBase.x)<11&&Math.abs(z-cableBase.z)<11?cableBase:null;
  if(p){
    const {u,v}=local(p,x,z),side=Math.abs(u);
    // Two mutually exclusive carriage slots beside a central island.
    if(side>1.55&&side<5.92&&Math.abs(v)<3.37)return true;
    if(side>5.36&&side<6.07&&Math.abs(v)<5.22)return true;
  }
  const u=x-lookout.x,v=z-lookout.z;
  if(Math.abs(u)>11||Math.abs(v)>10)return false;
  if((u+4.47)**2+(v-1.3)**2<1.28**2)return true;
  if(Math.abs(u)>8.6&&Math.abs(u)<9.55&&v> -6.2&&v<6.2)return true;
  if(Math.abs(u)<9.35&&v> -6.33&&v< -5.62)return true;
  return Math.abs(u)>3.22&&Math.abs(u)<9.35&&v>5.62&&v<6.33;
}
