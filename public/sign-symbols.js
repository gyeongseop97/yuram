// Lucide 0.468.0, adapted from the original 24px SVG geometry.
// https://github.com/lucide-icons/lucide/tree/0.468.0/icons
// Copyright Lucide Contributors and Cole Bemis. See lucide-license.txt (ISC/MIT).
const paths={
  "bike":["M15 17.5a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0Z","M2 17.5a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0 -7 0Z","M14 5a1 1 0 1 0 2 0a1 1 0 1 0 -2 0Z","M12 17.5V14l-3-3 4-3 2 3h2"],
  "bus":["M8 6v6","M15 6v6","M2 12h19.6","M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3","M5 18a2 2 0 1 0 4 0a2 2 0 1 0 -4 0Z","M9 18h5","M14 18a2 2 0 1 0 4 0a2 2 0 1 0 -4 0Z"],
  "camera":["M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z","M9 13a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z"],
  "coffee":["M10 2v2","M14 2v2","M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1","M6 2v2"],
  "map-pin":["M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0","M9 10a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z"],
  "music":["M9 18V5l12-2v13","M3 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z","M15 16a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z"],
  "scissors":["M3 6a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z","M8.12 8.12 12 12","M20 4 8.12 15.88","M3 18a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z","M14.8 14.8 20 20"],
  "ship":["M12 10.189V14","M12 2v3","M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6","M19.38 20A11.6 11.6 0 0 0 21 14l-8.188-3.639a2 2 0 0 0-1.624 0L3 14a11.6 11.6 0 0 0 2.81 7.76","M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1s1.2 1 2.5 1c2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"],
  "shirt":["M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"],
  "shopping-bag":["M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z","M3 6h18","M16 10a4 4 0 0 1-8 0"],
  "square-parking":["M5 3h14q2 0 2 2v14q0 2-2 2h-14q-2 0-2-2v-14q0-2 2-2Z","M9 17V7h4a3 3 0 0 1 0 6H9"],
  "store":["m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7","M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8","M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4","M2 7h20","M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7"],
  "train-front":["M8 3.1V7a4 4 0 0 0 8 0V3.1","m9 15-1-1","m15 15 1-1","M9 19c-2.8 0-5-2.2-5-5v-4a8 8 0 0 1 16 0v4c0 2.8-2.2 5-5 5Z","m8 19-2 3","m16 19 2 3"],
  "tram-front":["M6 3h12q2 0 2 2v12q0 2-2 2h-12q-2 0-2-2v-12q0-2 2-2Z","M4 11h16","M12 3v8","m8 19-2 3","m18 22-2-3","M8 15h.01","M16 15h.01"],
  "trees":["M10 10v.2A3 3 0 0 1 8.9 16H5a3 3 0 0 1-1-5.8V10a3 3 0 0 1 6 0Z","M7 16v6","M13 19v3","M12 19h8.3a1 1 0 0 0 .7-1.7L18 14h.3a1 1 0 0 0 .7-1.7L16 9h.2a1 1 0 0 0 .8-1.7L13 3l-1.4 1.5"],
  "utensils":["M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2","M7 2v20","M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"]
};
const cache=new Map();
export function drawSymbol(g,id,x,y,size,ink){
  if(!paths[id]||typeof Path2D==="undefined")return false;
  if(!cache.has(id))cache.set(id,paths[id].map(d=>new Path2D(d)));
  g.save();
  g.translate(x-size/2,y-size/2);g.scale(size/24,size/24);
  g.strokeStyle=ink;g.lineWidth=2.05;g.lineCap="round";g.lineJoin="round";
  for(const p of cache.get(id))g.stroke(p);
  g.restore();return true;
}
export function signSymbol(label){
  if(/주차/.test(label))return "square-parking";
  if(/자전거|대여소|따릉/.test(label))return "bike";
  if(/버스|정류|터미널/.test(label))return "bus";
  if(/KTX|기차|동대구역|대구역/.test(label))return "train-front";
  if(/도시철도|지하철|역$|호선|중앙로역|반월당역/.test(label))return "tram-front";
  if(/나루|유람선|선착|보트|크루즈/.test(label))return "ship";
  if(/공원|숲|산책|정원/.test(label))return "trees";
  if(/커피|카페|다방|제과|찻집|로스터/.test(label))return "coffee";
  if(/시장|상회|상점|잡화/.test(label))return "store";
  if(/백화점|쇼핑|상가|양품|편의점/.test(label))return "shopping-bag";
  if(/사진|필름|스튜디오/.test(label))return "camera";
  if(/식당|만두|떡볶|밥|냉면|분식|국수|곱창|야장/.test(label))return "utensils";
  if(/악기|음반|연주|음악|광석|공연/.test(label))return "music";
  if(/의상|패션|옷방|의류/.test(label))return "shirt";
  if(/이발|미용|헤어|살롱/.test(label))return "scissors";
  if(/종합안내|관광|안내소/.test(label))return "map-pin";
  return "";
}
