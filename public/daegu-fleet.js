import {carSpecs} from "./daegu-car.js";

// Use the existing two-bit class and paint seed on the wire. Sender,
// passengers, observers and collision checks reconstruct the same design.
const heights={sedan:1.664,suv:1.794,mini:1.659,sport:1.368,box:1.968,coupe:1.514,gt:1.491,cross:1.706,evy:1.68,peak:1.79,wagon:1.58,retro:1.48,bmw:1.494,g80:1.534,
  trek:1.92,shuttle:1.96,rally:1.524,apex:1.303};
export const styles=Object.entries(heights).map(([model,top])=>({...carSpecs[model],model,top}));
// Change only four duplicate entries. Keep the compact parking-loop
// footprints, job vehicles and taxis independent of the expanded roster.
const classes=[
  [0,12,6,5,0,6,3,5,10,13,0,11,8,3,10,0],
  [1,7,1,4,14,1,15,7,8,9,10,8,9,1,9,8],
  [2,2,5,17,3,2,0,7,16,2,11,0,8,10,9,2]
];
const bike={...styles[2],width:.84,length:2.05,top:1.78,axle:1.38,seatX:0,seatY:.82,frontZ:-.1};
const cleaner={...styles[4],width:2.18,length:5.18,top:2.75};
export function fleetSpec(type,paintIndex,cab,job=0){
  if(job===1)return bike;
  if(job===2)return cleaner;
  return styles[cab?0:classes[type][(paintIndex^(paintIndex>>>6))&15]];
}
