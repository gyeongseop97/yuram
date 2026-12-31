import {carRentals,apronDepth} from "./daegu-car.js";
import {visitorLots} from "./daegu-city-parks.js";
import {SIZE} from "./daegu-art-grid.js";

// Bake lines into the same tile as the asphalt, even at tile boundaries.
export function paintLots(g,tile,u,v,scale){
 for(const r of carRentals){
   if(r.parking||Math.abs(r.x-tile.x)>SIZE/2+18||Math.abs(r.z-tile.z)>SIZE/2+18)continue;
   g.save();g.translate((r.x-u)*scale,(r.z-v)*scale);
   g.transform(r.cos*scale,r.sin*scale,r.sin*scale,-r.cos*scale,0,0);
   g.beginPath();g.moveTo(-1.7,-4);g.lineTo(1.75,-4);g.lineTo(1.75,4);
   g.lineTo(-1.76,apronDepth);g.lineTo(-3.2,apronDepth);g.lineTo(-3.2,0);g.closePath();
   g.fillStyle="#626b73";g.fill();
   g.lineWidth=.12;g.strokeStyle="#90dcee";
   g.strokeRect(-1.48,-3,2.96,6);
   g.beginPath();g.moveTo(.4,4);g.lineTo(-.16,5.5);g.lineTo(-.76,4.3);
   g.strokeStyle="#f3f9ff";g.lineWidth=.23;g.stroke();
   g.restore();
 }
 for(const l of visitorLots){
   if(Math.abs(l.x-tile.x)>SIZE/2+36||Math.abs(l.z-tile.z)>SIZE/2+36)continue;
   const a=Math.sin(l.yaw),b=Math.cos(l.yaw);
   g.save();
   g.translate((l.x-u)*scale,(l.z-v)*scale);
   g.transform(-b*scale,a*scale,a*scale,b*scale,0,0);
   g.fillStyle="#666e74";
   g.fillRect(-3.38,Math.min(0,1.9-l.gap),6.76,l.end+Math.max(0,l.gap-1.9));
   for(const bay of l.bays){
     const x=bay.side*6.33-2.99;
     g.fillStyle="#60686e";g.fillRect(x,bay.v-1.61,5.98,3.22);
     g.strokeStyle="#fff9dd";g.lineWidth=.13;
     g.strokeRect(x+.04,bay.v-1.54,5.9,3.08);
   }
   g.fillStyle="#f0c75e";
   for(const s of [-1,1])g.fillRect(3.18*s-.08,0,.16,2.95);
   g.restore();
 }
}
export function buildLots(k,tile){
 for(const l of visitorLots){
   if(Math.floor(l.x/SIZE)!==tile.u||Math.floor(l.z/SIZE)!==tile.v)continue;
   const frame=p=>k.frame(p.x,p.z,l.yaw);
   const f=frame(l.sign);
   f.pole(0,1.22,0,.085,2.44,0x334556);
   f.box(0,2.52,0,1.81,1.25,.14,0x1b466e);
   for(const side of [-1,1])f.sign(0,2.52,.076*side,1.74,1.19,"P",l.label,2,side<0?Math.PI:0);
   for(const b of l.bays){
     const t=frame(l.at(8.84*b.side,b.v));
     t.box(0,.075,0,.19,.15,1.53,0x303436);
     for(const z of [-.52,.52])t.box(0,.08,z,.2,.16,.26,0xffb737);
   }
   if(!l.garage)continue;
   for(const post of l.posts.slice(1)){
     const t=frame(post);
     t.mass(0,1.64,0,.35,3.28,.35,0xc4c7c4);
     for(const h of [.5,.85])t.box(0,h,0,.37,.17,.37,0xffc651);
   }
   const deck=frame(l.at(6.4,l.end/2));
   deck.mass(0,6.48,0,6.63,6.82,13.75,0x424f59);
   for(const h of [3.31,6.46,9.6]){
     deck.mass(0,h,0,7,.55,14.06,0xe4e2d8);
     if(h<9)for(let j=0;j<6;j++)deck.box(0,h+.61+j*.4,0,6.86,.15,13.94,0x94a3ad);
   }
   deck.box(0,4.5,-7.04,5.6,1.51,.09,0x1c4668);
   deck.sign(0,4.5,-7.1,5.53,1.46,"P   사일동","DONGSEONG  ·  PARKING",2,Math.PI);
 }
}