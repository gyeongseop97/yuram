// Shared identifiers only. The room validator never has to load terrain or rendering.
export const cityLines={
  red:["station","sincheonRail","chilseong","daegu","jungang","banwoldang","myeongdeok"],
  green:["cheongna","banwoldang","hospital"],
  scenic:["marketBus","marketRailBus","jungangBus","parkBus","samdeokBus","kimBus"]
};
export function validCityTrip(r){
  if(typeof r.line!=="string"||!Object.hasOwn(cityLines,r.line)||r.back!==undefined)return false;
  const line=cityLines[r.line];
  return r.kind===(r.line==="scenic"?"bus":"metro")&&r.from!==r.to&&line.includes(r.from)&&line.includes(r.to);
}
