// 포항: 버스 노선 간선(route)과 이면도로(contextRoads)의 굽은 구간을 실제 선형(OpenStreetMap, ODbL)으로 다듬는다.
// 게임 도로의 꼭짓점은 그대로 두고, 굽은 길이 직선으로 줄여져 있던 구간에만 실제 선형의 중간 점을 끼워 넣는다.
//
//   1) 실제 선형 내려받기(Overpass API). 질의:
//        [out:json][timeout:90];
//        way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|pedestrian|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"](36.036,129.305,36.092,129.386);
//        out geom tags;
//   2) node scripts/refine-pohang-roads.mjs <내려받은.json>           → 바뀔 양만 본다
//      node scripts/refine-pohang-roads.mjs <내려받은.json> --write   → public/pohang-geography.js 를 고쳐 쓴다
//   이미 다듬은 자료에 다시 돌려도 더 바뀌지 않는다.
import {readFileSync,writeFileSync} from "node:fs";
import {loadOsm,bendLine,replaceArray,coords} from "./road-shape.mjs";
import geo from "../public/pohang-geography.js";
const source=process.argv[2];
if(!source||source.startsWith("--")){console.error("내려받은 OSM JSON 경로를 주세요.");process.exit(1);}
const osm=loadOsm(source,{lon0:129.378,lat0:36.055,mx:89950,mz:111020});
const fix=line=>bendLine(osm,line.map(([x,z])=>({x,z})));
const tally={lines:0,touched:0,added:0,worst:0};
const count=r=>{tally.lines++;if(r.added){tally.touched++;tally.added+=r.added;tally.worst=Math.max(tally.worst,r.worst);}return r;};
const route=count(fix(geo.route)).points;
const context=geo.contextRoads.map(([width,way])=>[width,count(fix(way)).points]);
console.log(`포항: 선 ${tally.lines}개 중 ${tally.touched}개 보정, 점 ${tally.added}개 추가, 최대 ${tally.worst.toFixed(1)} m 이동`);
if(process.argv.includes("--write")){
 const file=new URL("../public/pohang-geography.js",import.meta.url);
 let text=readFileSync(file,"utf8");
 text=replaceArray(text,"route",coords(route));
 text=replaceArray(text,"contextRoads","["+context.map(([width,points])=>`[${width},${coords(points)}]`).join(",")+"]");
 writeFileSync(file,text);
 console.log("public/pohang-geography.js 고쳐 씀");
}
