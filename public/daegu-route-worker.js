import {route} from "./daegu-path.js";
import {receiveObstacles} from "./daegu-obstacles.js";

// The module (and its lazy road cache) lives in this worker between requests.
// Do not repeat a large search on the rendering thread if one target is bad.
self.onmessage=({data:{id,start,end,obstacles}})=>{
  try{
    receiveObstacles(obstacles);
    self.postMessage({id,steps:route(start,end)});
  }catch(error){
    console.error("Daegu route failed",error);
    self.postMessage({id,steps:[]});
  }
};
