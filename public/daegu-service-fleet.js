import * as T from "three";
import {parts} from "./travel-parts.js";
import {indicatorPhase} from "./daegu-car.js";

// A delivery scooter and a compact dawn sweeper. Local +Z is the front.
function scooter(){
 const m=parts(T),box=new T.BoxGeometry(),ring=new T.CylinderGeometry(1,1,1,16);
 const rubber=0x222433,steel=0x9ba8ae,red=0xe64e38;
 for(const z of [-.66,.69]){
   for(const [r,w,c] of [[.293,.15,rubber],[.207,.16,steel],[.15,.17,0x454948],[.06,.18,steel]])
     m.add(ring,c,0,.293,z,r,w,r,0,0,Math.PI/2);
   for(const s of [-1,1])m.tube(steel,.024,[[s*.108,.29,z],[s*.103,.54,z*.8],[s*.093,.75,z*.65]],5,6);
 }
 m.add(box,rubber,0,.29,0,.4,.11,.84);
 m.add(box,red,0,.55,-.35,.43,.35,.78);
 m.add(box,rubber,0,.764,-.214,.41,.14,.73);
 m.add(box,red,0,.66,.44,.48,.64,.18,-.23);
 m.add(box,0xfdf6cb,0,.88,.51,.27,.126,.05);
 m.add(box,0x18586a,0,1.05,-.705,.61,.53,.49);
 m.add(box,0xfdf4da,0,1.06,-.705,.618,.095,.50);
 m.add(box,0x223444,0,1.34,-.705,.63,.053,.51);
 m.add(box,0xff4327,0,.68,-.776,.28,.105,.06);
 m.add(box,steel,0,1.2,.29,.68,.046,.049);
 m.tube(rubber,.032,[[0,.8,.4],[0,1.03,.41],[0,1.2,.29]],5,7);
 for(const s of [-1,1]){
   m.tube(0x344353,.087,[[.09*s,.85,-.1],[.185*s,.77,.16],[.16*s,.41,.1]],7,8);
   m.add(box,0xefe8d7,.16*s,.38,.166,.13,.095,.209);
   m.tube(rubber,.012,[[s*.29,1.2,.29],[s*.34,1.34,.35],[s*.37,1.39,.38]],4,6);
   m.add(box,steel,.37*s,1.39,.38,.112,.084,.04);
 }
 return m.finish();
}
function sweeper(){
 const m=parts(T),box=new T.BoxGeometry();
 m.add(box,0x54827b,0,1.485,-1.07,2.08,2.02,2.84);
 m.add(box,0xedf2ed,0,2.5,-1.07,2.12,.153,2.92);
 m.add(box,0xd9d9cc,0,1.29,-1.07,2.1,.22,2.86);
 for(let i=0;i<8;i++)m.add(box,0x94aaa0,0,1.81,-2.31+i*.335,2.116,.96,.034);
 for(const s of [-1,1]){
   m.add(box,0xfbaf22,.79*s,2.655,.26,.255,.134,.174);
   m.add(box,0xff4a31,.85*s,.77,-2.506,.191,.32,.04);
   m.add(new T.CylinderGeometry(.25,.38,.18,12),0x293133,.78*s,.111,1.95);
 }
 return m.finish();
}
export function serviceFleet(batch){
 const lit=new T.MeshLambertMaterial({vertexColors:true});
 const amber=new T.MeshBasicMaterial({color:0xff9c17,toneMapped:false,side:T.DoubleSide});
 amber.color.multiplyScalar(1.42);
 const blink=batch(new T.BoxGeometry(1,1,1),amber);
 let bike,truck;
 const m=new T.Matrix4();
 return (v,car,time)=>{
   if(v.job===1)(bike??=batch(scooter(),lit))(car.matrix);
   if(v.job===2)(truck??=batch(sweeper(),lit))(car.matrix);
   if(!v.indicator||!indicatorPhase(time))return;
   const {width,length}=v.spec;
   for(const s of [-1,1])if(v.indicator&(s>0?1:2)){
     for(const end of [-1,1]){
       const twoWheels=v.job===1;
       m.makeScale(twoWheels?.096:.18,twoWheels?.055:.081,twoWheels?.059:.092);
       if(twoWheels)m.setPosition(s*.194,end>0?.88:.701,end>0?.539:-.791);
       else m.setPosition(s*width*.382,end>0?.72:.82,end>0?length*.5-.09:-2.53);
       blink(m.premultiply(car.matrix));
     }
   }
 };
}
