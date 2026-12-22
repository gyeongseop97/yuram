// Shared identifiers only. The room validator never has to load terrain or rendering.
export const cityLines={
  red:["haean","dongchon","ayang","donggu","station","sincheonRail","chilseong","daegu","jungang","banwoldang",
    "myeongdeok","gyodae","yeongdae","hyeonchung","anjirang","daemyeong","seobu","songhyeon","wolchon","sangin","wolbae"],
  green:["daesil","gangchang","keimyung","seongseo","igok","yongsan","jukjeon","gamsam","duryu","naedang",
    "bangogae","cheongna","banwoldang","hospital","bank","beomeo","suseonggu","manchon","damti"],
  scenic:["marketBus","marketRailBus","jungangBus","parkBus","samdeokBus","kimBus"]
};
export function validCityTrip(r){
  if(typeof r.line!=="string"||!Object.hasOwn(cityLines,r.line)||r.back!==undefined)return false;
  const line=cityLines[r.line];
  return r.kind===(r.line==="scenic"?"bus":"metro")&&r.from!==r.to&&line.includes(r.from)&&line.includes(r.to);
}
