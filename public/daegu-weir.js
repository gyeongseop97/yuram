// Gangjeong–Goryeong weir. Coordinates in Daegu local metres from
// OpenStreetMap contributors, ways 553763625, 277950295, 609528208–9,
// 610069869, 610069872, 610069879/83/85 and 610069888/90. ODbL 1.0.
// https://www.openstreetmap.org/copyright
// The 12–13.3 m span includes the separate walkways, not just the cycleway.
export const weirHalf=6.1,weirY=-26;
export const tower={x:-12238.21,z:3229.01,dx:-.494,dz:.8695,side:1,r:32.1,y:0,neck:6,at:348.1};
export const island={x:-12211.49,z:3241.67,dx:-.646,dz:.7634,side:-1,r:32.1,y:-2.05,neck:9.4,at:345.9};
export const plazas=[tower,island];
export const trees=[[-21,5],[-15,19],[-3,25],[12,21],[21,11],[17,5]];
export const spillway={x:-12185.67,z:3223.05,dx:.622,dz:-.783,side:1,len:39.6,half:1.72};
// Station along the original roadway and offset towards the outside of
// each semicircle. The lower island has a short stepped entry.
export const atWeir=(p,u,v)=>[p.x+p.dx*u-p.dz*p.side*v,p.z+p.dz*u+p.dx*p.side*v];
export const islandRise=v=>island.y*Math.min(1,Math.max(0,1+v/5.7));
function landing(x,z,p){
  const a=x-p.x,b=z-p.z,u=a*p.dx+b*p.dz,v=(b*p.dx-a*p.dz)*p.side;
  if(v>=0){
    if(u*u+v*v<p.r**2)return p.y;
  }else if(Math.abs(u)<p.neck&&v>=-(p===tower?11:10)){
    return p===tower?0:islandRise(v);
  }
}
export function lookoutLevel(x,z){
  if(x< -12271||x> -12157||z<3190||z>3275)return;
  for(const p of plazas){
    const y=landing(x,z,p);
    if(y!==undefined)return weirY+y;
  }
  const a=x-spillway.x,b=z-spillway.z,d=a*spillway.dx+b*spillway.dz;
  if(d>=-2&&d<spillway.len&&Math.abs(b*spillway.dx-a*spillway.dz)<spillway.half)return weirY+island.y;
}
export function weirBarrier(x,z){
  if(x< -12273||x> -12175||z<3190||z>3276)return false;
  const a=x-tower.x,b=z-tower.z;
  if((a+tower.dz*3.1)**2+(b-tower.dx*3.1)**2<2.6**2)return true;
  const dx=x-island.x,dz=z-island.z,u=dx*island.dx+dz*island.dz,v=dx*island.dz-dz*island.dx;
  if(v>0)for(const [i,j] of trees)if((u-i)**2+(v-j)**2<1.6**2)return true;
  return false;
}
