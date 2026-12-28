import {addLandmarks,addObstacle,addZone} from "./layout.js";
import {subwayBoard} from "./transport-signs.js";
import {insideCorridorPolygon,corridorProfile} from "./sejong-corridor-layout.js";
import {plazaAvenueOutline,plazaEastSidewalks,plazaOutline} from "./plaza-layout.js";
import {plazaWestPavement} from "./gwanghwamun-plaza.js";
import {bukchonPavers} from "./bukchon-surfaces.js";
import {gradeAvenueMeshes} from "./avenue-terrain.js";
import {makeStreetSurfaceCut} from "./street-surface-cuts.js";
import {makeCrosswalkMarkings} from "./crosswalk-markings.js";
import {asphaltMaterial,kerbStoneMesh,kerbCells} from "./street-kit-mesh.js";
import {lineSections} from "./street-kit.js";
import {seoulKerbHeight} from "./seoul-kerbs.js";
import {paintMaterial,roadPaint} from "./road-paint.js";

const point=(x,y)=>({x,y});
const walk=(name,width,points,kind="walk")=>({name,width,kind,points:points.map(([x,y])=>point(x,y))});
export const subwayAccessPaths=[
  walk("시청역 남쪽 보도",7,[[522,285],[543,298],[551,317],[546,336],[534,349],[522,374],[519,397]]),
  walk("시청역 덕수궁길 보도",8,[[475,307],[470,325],[464,346],[465.8,357],[460,365],[445,377],[438,395],[434,405]]),
  // Meet the east sidewalk before the corner of The Plaza hotel.
  walk("시청역 남쪽 횡단보도",6,[[467.5,334],[503,336],[545,331.5]],"crossing"),
  walk("광화문역 서쪽 보도",8,[[443,-413],[434,-416.7],[418,-417.2],[400,-418],[364,-418],[331,-418],[320,-427],
    [317,-438],[302,-446],[298,-455]]),
  walk("광화문역 동쪽 보도",8,[[524,-324],[526,-346],[527,-376],[530,-388]]),
  walk("경복궁역 사직로 보도",7,[[388,-884],[356,-886],[321,-886],[275,-886],[239,-887],[207,-896],
    [178,-905],[150,-909],[125,-915],[112,-920],[110,-933],[84,-941],[63,-931]]),
  walk("경복궁역 자하문로 보도",7.4,[[149,-908],[145,-891],[148,-872],[139,-866],[102,-869],[70,-879],[64,-881]]),
  walk("경복궁역 서측 횡단보도",5.5,[[65,-930],[67,-907],[66,-883]],"crossing"),
  walk("경복궁역 북서쪽 보도",6.4,[[64,-932],[72,-947],[77,-956],[80,-961]]),
  walk("시청역 1번 출구 앞",6.1,[[461.2,351.65],[461.2,359.45],[464.6,362.4]])
];

const cities={
  city:["시청역","덕수궁 · 서울광장",0x008c58],
  plaza:["광화문역","광화문광장",0x8255ac],
  palace:["경복궁역","경복궁 · 사직로",0xe97c1c],
  euljiro:["을지로입구역","환구단 · 소공동",0x008c58],
  station:["서울역","서울역광장 · 숭례문",0x27588f],
  anguk:["안국역","북촌 · 안국동",0xe97c1c]
};
function entrance(area,number,x,y,heading){
  const [station,district,color]=cities[area],angle=heading*Math.PI/180;
  const front=distance=>point(x+Math.sin(angle)*distance,y+Math.cos(angle)*distance);
  return {id:area+"-exit-"+number,station,district,color,area,number,mode:"subway",name:station+" "+number+"번 출구",x,y,angle,
    door:front(3.35),arrive:{...front(5.35),heading:(180-heading+360)%360}};
}

// Survey anchors from OpenStreetMap's entrance nodes. Short offsets fit the
// project's existing street widths and preserve a clear landing for each exit.
export const expandedSubwayStops=[
  entrance("station",1,17.7,1415.4,90),entrance("station",2,52,1281.7,180),entrance("station",3,109.4,1125.4,35),
  entrance("station",4,137.7,1155,35),entrance("station",5,130.8,1191.8,80),entrance("station",6,155.7,1227.3,70),
  entrance("station",7,184.3,1237.4,180),entrance("station",8,171.8,1292.6,180),entrance("station",9,155.5,1317.4,180),
  entrance("station","9-1",110.3,1426.8,0),
  entrance("station",10,199.83,1524.46,180),entrance("station",11,142.71,1593.60,180),
  entrance("station",12,108.93,1697.06,0),entrance("station",13,70.54,1683.50,0),
  entrance("station",14,84.52,1579.23,180),entrance("station",15,-196.16,1592.12,0),
  {...entrance("station","경의1",12.6,1260.83,90),name:"경의중앙선 서울역 1번 출구"},
  entrance("city",1,461.2,354.4,0),entrance("city",4,523.2,105,0),entrance("city",5,525.3,187.4,0),
  entrance("city",6,547.8,328.6,0),entrance("city",7,518.3,388.3,0),entrance("city",12,434.7,395.8,0),
  entrance("plaza",1,299.5,-452.5,0),entrance("plaza",2,522.6,-521.7,0),entrance("plaza",3,526.4,-384.9,0),
  entrance("plaza",4,525.5,-322.4,180),entrance("plaza",5,522.9,-224.6,0),entrance("plaza",6,454.8,-221.5,90),
  entrance("plaza",8,321.0,-434.6,0),entrance("plaza",9,480.3,-388.8,0),
  entrance("palace",1,61.6,-932.5,90),entrance("palace",2,80.2,-953.1,180),entrance("palace",3,104.5,-936.3,90),
  entrance("palace","3-1",113.4,-916.7,90),entrance("palace",4,145.4,-906.8,90),
  entrance("palace",6,146.5,-869.5,-90),entrance("palace",7,62.5,-879.4,90),
  entrance("euljiro",3,669.1,227,0),entrance("anguk",1,1136.1,-924.7,90)
];

// 길의 한쪽 가장자리. sign: 진행 방향의 왼쪽(+1) 또는 오른쪽(-1).
const side=({width,points},sign)=>points.map((point,index)=>{
  const before=points[Math.max(0,index-1)],after=points[Math.min(points.length-1,index+1)];
  const dx=after.x-before.x,dy=after.y-before.y,length=Math.hypot(dx,dy);
  return {x:point.x+sign*dy*width/(2*length),y:point.y-sign*dx*width/(2*length)};
});
const band=path=>[...side(path,1),...side(path,-1).reverse()];
const pavement=subwayAccessPaths.map(band);

// 시청 앞 교차로의 차도. 세종대로의 차도는 시청 앞(y 316)에서 끝나고 서울역 쪽 차도는 y 400 에서 시작해,
// 그 사이에는 횡단보도 하나만 맨땅 위에 떠 있었다. 양쪽 보도 사이를 차도로 메우고 가장자리에 연석을 세운다.
export const cityHallJunction=(()=>{
  const named=name=>subwayAccessPaths.find(path=>path.name===name);
  const [north,,westKerb,eastKerb]=corridorProfile.at(-1),south=399.6;
  // 남쪽으로 내려가는 선에서 y 가 top 과 bottom 사이인 부분.
  const between=(line,top,bottom)=>{
    const part=[];
    for(let i=1;i<line.length;i++){
      const a=line[i-1],b=line[i];
      if(b.y<=top||a.y>=bottom)continue;
      const at=y=>point(a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y),y);
      if(!part.length)part.push(a.y<top?at(top):a);
      part.push(b.y>bottom?at(bottom):b);
    }
    return part;
  };
  // 서쪽 보도의 차도 쪽 가장자리와 동쪽 보도의 차도 쪽 가장자리.
  const west=between(side(named("시청역 덕수궁길 보도"),1),north,south);
  const east=between(side(named("시청역 남쪽 보도"),-1),north,south);
  const crossing=named("시청역 남쪽 횡단보도"),gate=crossing.width/2+.7;
  // 연석은 세종대로 보도의 남쪽 끝을 돌아 내려오고, 횡단보도 앞에서는 끊기며 낮아진다.
  const runs=(line,corner,sign,at)=>[
    {side:sign,points:[corner,...between(line,north,at.y-gate)]},
    {side:sign,points:between(line,at.y+gate,south)}
  ].filter(run=>run.points.length>1);
  return {
    crossing:crossing.name,
    road:[...west,point(east.at(-1).x,south),...east.slice().reverse()],
    // side: 진행 방향의 오른쪽(+1) 또는 왼쪽(-1)에 보도가 있다(street-kit.js lineSections).
    kerbs:[...runs(west,point(westKerb,north),1,crossing.points[0]),...runs(east,point(eastKerb,north),-1,crossing.points.at(-1))]
  };
})();
const inside=(x,y,polygon)=>insideCorridorPolygon(x,y,polygon);
const accessBounds=pavement.map(outline=>{
  const xs=outline.map(p=>p.x),ys=outline.map(p=>p.y);
  return {outline,minX:Math.min(...xs),maxX:Math.max(...xs),minY:Math.min(...ys),maxY:Math.max(...ys)};
});
addZone({name:"지하철 출입구 보행로",
  contains:(x,y)=>accessBounds.some(({outline,minX,maxX,minY,maxY})=>
    x>=minX&&x<=maxX&&y>=minY&&y<=maxY&&inside(x,y,outline))&&!inside(x,y,plazaAvenueOutline),
  walkable:()=>true
});
addLandmarks(expandedSubwayStops.map(stop=>({...stop.arrive,name:stop.name})));

export function registerExpandedSubway(){
  for(const stop of expandedSubwayStops)if(stop.id!=="station-exit-1")addObstacle(stop.x,stop.y,2.42,4.9,stop.angle);
}

function* buildSubwayPavements(T,root,{wx,wz,matte},terrainHeight){
  const approaches=new T.Group();
  root.add(approaches);
  const cutSidewalks=makeStreetSurfaceCut(T,pavement.filter((_,index)=>subwayAccessPaths[index].kind!=="crossing"));
  const existing=[plazaOutline,plazaAvenueOutline,...plazaEastSidewalks,...plazaWestPavement()];
  const stone=bukchonPavers(T);
  function surface(parts,color,height,name="",tile=3.6){
    if(!parts.length)return;
    const shapes=parts.map(outline=>new T.Shape(outline.map(p=>new T.Vector2(wx(p.x),-wz(p.y)))));
    const geometry=new T.ShapeGeometry(shapes),{position,uv}=geometry.attributes;
    if(color?.map)for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)/tile,position.getY(i)/tile);
    geometry.rotateX(-Math.PI/2);
    const mesh=new T.Mesh(geometry,color?.isMaterial?color:matte(color));
    mesh.name=name;
    mesh.position.y=height;mesh.receiveShadow=true;
    mesh.userData.followTerrain=true;approaches.add(mesh);
  }
  // 시청 앞 교차로: 양쪽 보도 사이의 차도와 그 가장자리의 화강석 연석.
  surface([cityHallJunction.road],asphaltMaterial(),.013,"시청 앞 교차로",12);
  const kerbSections=cityHallJunction.kerbs.flatMap(({side,points})=>
    lineSections(points.map(p=>({x:wx(p.x),z:wz(p.y)})),{side,height:seoulKerbHeight}));
  for(const cell of kerbCells(kerbSections,48)){
    const kerb=kerbStoneMesh(cell.sections,()=>.013);
    if(!kerb)continue;
    kerb.userData.followTerrain=true;approaches.add(kerb);
  }
  for(const [index,outline] of pavement.entries()){
    if(subwayAccessPaths[index].kind==="crossing"){
      const road=cutSidewalks(outline),markings=makeCrosswalkMarkings(T,road);
      const {width,points}=subwayAccessPaths[index],paint=[],tactile=[];
      const bends=points.slice(1,-1);
      // 횡단보도 자리도 둘레의 차도와 같은 아스팔트이고, 흰 띠는 그 위에 칠한 도료다.
      // 차도가 깔린 교차로에서는 그 차도 바로 위에 눕히고, 차도가 없는 곳에서는 보도 위로 올린다.
      const laid=subwayAccessPaths[index].name===cityHallJunction.crossing,base=laid?.019:.061;
      surface(road,asphaltMaterial(),base,"",12);
      for(let i=1;i<points.length;i++){
        const bands=markings(points[i-1],points[i],width);
        paint.push(...bands.paint);
        tactile.push(...bands.tactile.filter(part=>!bends.some(bend=>
          part.some(p=>Math.hypot(p.x-bend.x,p.y-bend.y)<.87))));
      }
      surface(paint,paintMaterial(roadPaint.white),base+(laid?.005:.009));
      surface(tactile,0xbba05a,.069);
    }else{
      const {name}=subwayAccessPaths[index],cut=makeStreetSurfaceCut(T,existing);
      surface(cut(outline),stone,.031,name);
      existing.push(outline);
    }
    yield;
  }
  if(terrainHeight)yield* gradeAvenueMeshes(T,approaches.children,terrainHeight);
}

export function* buildSubwayAccess(T,root,kit,floorAt,{terrainHeight,stationBand}={}){
  const {wx,wz,box}=kit;
  if(!stationBand)yield* buildSubwayPavements(T,root,kit,terrainHeight);
  for(const stop of expandedSubwayStops){
    if(stationBand?stop.area!=="station"||stop.y<stationBand[0]||stop.y>=stationBand[1]:stop.area==="station")continue;
    if(stop.id==="station-exit-1")continue; // The two glass-covered flights share the plaza mesh.
    const group=new T.Group();group.name=stop.name;
    group.position.set(wx(stop.x),floorAt(stop),wz(stop.y));
    group.rotation.y=stop.angle;root.add(group);
    const part=(color,x,y,z,w,h,d)=>box(color,x,y,z,w,h,d,group);
    part(0x5d5c55,0,-.105,0,2.34,.24,4.80);
    part(0x302f2f,0,.07,0,2.36,.14,4.8);
    for(let step=0;step<6;step++)part(step%2?0x6d6c64:0x535653,0,.13+step*.014,1.91-step*.66,2.16,.058,.64);
    for(const side of [-1,1]){
      part(0x667275,side*1.16,.23,0,.14,.45,4.9);
      part(0x9bb6b2,side*1.16,.77,0,.065,.68,4.75);
      for(const end of [-2.31,2.31])part(0x5b676b,side*1.15,1.32,end,.11,2.62,.11);
    }
    part(0x788083,0,2.60,0,2.62,.13,5.1);
    part(stop.color,0,2.34,2.52,2.53,.42,.11);
    part(0xb99b4e,0,.055,2.64,2.39,.038,.26);
    const sign=new T.Mesh(new T.PlaneGeometry(2.39,.42),subwayBoard(T,stop));
    sign.position.set(0,2.34,2.59);group.add(sign);
    yield;
  }
}
