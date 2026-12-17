import {route} from "./daegu-path.js";

// The module (and its lazy road cache) lives in this worker between requests.
// Do not repeat a large search on the rendering thread if one target is bad.
self.onmessage=({data:{id,start,end}})=>{
  try{
    self.postMessage({id,steps:route(start,end)});
  }catch(error){
    console.error("Daegu route failed",error);
    self.postMessage({id,steps:[]});
  }
};
