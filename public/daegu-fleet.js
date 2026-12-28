import {carSpecs} from "./daegu-car.js";

// Use the existing two-bit class and paint seed on the wire. Sender,
// passengers, observers and collision checks reconstruct the same design.
const heights={sedan:1.664,suv:1.794,mini:1.659,sport:1.368,box:1.968,coupe:1.514,gt:1.491,cross:1.706};
export const styles=Object.entries(heights).map(([model,top])=>({...carSpecs[model],model,top}));
const classes=[[0,0,6,5,0,6,3,5],[1,7,1,4,7,1,4,7],[2,2,5,2,3,2,0,7]];
export function fleetSpec(type,paintIndex,cab){
  return styles[cab?0:classes[type][(paintIndex^(paintIndex>>>6))&7]];
}
