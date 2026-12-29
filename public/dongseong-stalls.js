import {stalls,facades} from "./dongseong-market.js";
import {shopLabels} from "./daegu-shopfront.js";
import {SIZE} from "./daegu-art-grid.js";
export function popups(k,tile){
 const owns=(x,z)=>Math.abs(x-tile.x)<SIZE/2&&Math.abs(z-tile.z)<SIZE/2;
 for(const [x,z,yaw,brand] of facades){
  if(!owns(x,z))continue;
  const f=k.frame(x,z,yaw),c=shopLabels[brand];
  f.mass(0,1.26,.17,3.29,2.56,.22,0x353636);
  f.panel(0,1.29,.31,3.05,2.22,0xb2bcb6,3,1);
  for(const u of [-1.52,-.41,.41,1.52])f.box(u,1.17,.34,.07,2.3,.06,0x3c3534);
  f.box(0,2.65,.21,3.52,.75,.43,c[2]);
  f.sign(0,2.66,.44,3.4,.68,c[0],c[1],brand%11);
  f.box(0,2.27,.58,3.47,.065,.63,c[2],0,.1);
 }
 const palette=[0xc5513b,0x257968,0xe69034,0x3d719c,0xab6279,0xc34838,0x497752,0x37668b];
 for(const [i,p] of stalls.entries()){
   if(!owns(p.x,p.z))continue;
   const f=k.frame(p.x,p.z,p.yaw),color=palette[i];
   for(const u of [-1.3,1.3])for(const z of [-.59,.59])f.pole(u,1.11,z,.036,2.22,0x473c36);
   for(const side of [-1,1])for(let j=0;j<9;j++){
     const u=(j-4)*.33,c=j%2?0xfff3d9:color;
     f.box(u,2.36,side*.395,.331,.048,.92,c,0,side*.5);
     f.box(u,2.07,side*.797,.331,.186,.048,c);
   }
   f.mass(0,.45,.386,2.59,.88,.56,0xb38257);
   f.box(0,.92,.38,2.72,.094,.7,0xeac99b);
   for(let j=0;j<3;j++){
     const u=(j-1)*.79;
     f.box(u,1,.36,.73,.08,.45,0x745133);
     for(let n=0;n<5;n++){
       const a=u+(n%3-1)*.21,z=n>2?.26:.47;
       if(i%2)f.pole(a,1.18,z,.085,.29,[0xd6ab81,0x9d6242,0xfce4b6][j]);
       else f.lamp(a,1.11,z,.188,.157,.18,[0xc57a40,0xe5ae66,0xeda969][j],0,true);
     }
   }
   f.sign(0,1.826,.73,1.95,.409,p.name,"",i+1);
   f.sign(0,1.826,-.73,1.95,.409,p.name,"",i+1,Math.PI);
   for(const u of [-1.08,1.08])f.lamp(u,1.85,.54,.14,.185,.14,0xffdf94,0,true);
 }
}