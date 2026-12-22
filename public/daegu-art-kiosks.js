import {stands} from "./daegu-counters.js";

// Leave every interaction point and the centre of each through-route clear.
// A single footprint drives counter placement, camera collision and walking.
const offsets={
  "서문시장 간식":[-3,0],"교동 심야식당":[0,-3.4],
  "방천 다방":[-3.8,0],"역전 편의점":[-3.1,0],"호수정":[2.9,0],"강변 치맥":[2.45,0]
};
export const kiosks=stands.filter(p=>!p.storefront).map(({name,x,z,stock})=>{
  const [dx,dz]=offsets[name]??[-3,0];
  return {name,x:x+dx,z:z+dz,w:dx?1:2.46,d:dx?2.46:1,h:2.6,stock,
    front:dx>0?"w":dx<0?"e":"s",kind:"kiosk"};
});
