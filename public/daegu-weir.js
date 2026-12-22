// Gangjeong–Goryeong weir. Coordinates in Daegu local metres from
// OpenStreetMap contributors, ways 553763625, 277950295, 609528208–9,
// 610069869, 610069872, 610069879/83/85 and 610069888/90. ODbL 1.0.
// https://www.openstreetmap.org/copyright
// The 12–13.3 m span includes the separate walkways, not just the cycleway.
export const weirHalf=6.1,weirY=-26;
export const tower={x:-12238.21,z:3229.01,dx:-.494,dz:.8695,side:1,r:32.1,neck:6,at:348.1};
// Only Tanju-dae joins the road. The concrete apron opposite is well
// below the deck and has no pedestrian connection at the centre.
export const atWeir=(p,u,v)=>[p.x+p.dx*u-p.dz*p.side*v,p.z+p.dz*u+p.dx*p.side*v];
export function lookoutLevel(x,z){
  const a=x-tower.x,b=z-tower.z;
  if(Math.abs(a)>33||Math.abs(b)>33)return;
  const u=a*tower.dx+b*tower.dz,v=b*tower.dx-a*tower.dz;
  if(v>=0?u*u+v*v<tower.r**2:Math.abs(u)<tower.neck&&v>=-11)return weirY;
}
export function weirBarrier(x,z){
  const a=x-tower.x,b=z-tower.z;
  return (a+tower.dz*3.1)**2+(b-tower.dx*3.1)**2<2.6**2;
}
