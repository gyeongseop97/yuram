import {daeguPoint} from "./region-coordinates.js";
import {cafe} from "./daegu-fronts.js";
import {places,spot,coffee,plaza} from "./daegu-sites.js";
import {venueCounters} from "./daegu-venue.js";
import {cafeCounter} from "./daegu-river-cafe.js";
export const stands=[
  {...spot(places.seomun,0,-6),name:"서문시장 간식",stock:["hotteok","sikhye","riceCake"]},
  {...plaza,name:cafe.name,storefront:true,stock:["sikhye","coffee","icedAmericano","churros"]},
  {...places.gyodong,name:"교동 심야식당",stock:["highball","beer","yakgwa"]},
  {...places.kim,name:"방천 다방",stock:["icedAmericano","cake","bingsu"]},
  {...spot(places.station,0,-10),name:"역전 편의점",stock:["coffee","triangleRice","stationBurger"]},
  {...coffee,name:"호수정",stock:["greenLatte","coffee","parfait"]},
  {x:-11567,z:3344,name:"강변 치맥",heading:90,stock:["friedChicken","cannedBeer","sikhye","cupNoodles"]}
];
export const counters=[...venueCounters,cafeCounter,...stands.map(p=>({...daeguPoint(p),kind:p.stock[0],name:p.name,stock:p.stock,actionLabel:p.name+" 메뉴"}))];
