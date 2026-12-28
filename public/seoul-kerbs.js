// 서울의 차도 가장자리에 세우는 연석.
// 서울은 차도와 보도가 측량 다각형으로 구워져 있고 보도에 선 시설물이 많아 보도를 들어 올리지 않는다.
// 대신 세종대로처럼 낮은 화강석 연석과 측구를 차도 경계에 얹어 다른 도시와 같은 구분을 만든다.
import {boundaryKerbs,boundaryLines} from "./street-kit.js";

// 발이 따로 올라설 수 있는 높이(paving-contact 의 0.105 m) 안쪽.
export const seoulKerbHeight=.085;
const driven=new Set(["road"]),walked=new Set(["path","stone","verge","grass","grove"]);
// 지도 좌표 (x, y) 와 장면 좌표 (x-300, y-225).
const scene=([x,y])=>({x:x-300,z:y-225});

// surfaces: {kind, rings} 다각형, ground(x, y): 그 자리의 kind.
export function districtKerbs(surfaces,ground,{roads=driven,walks=walked,height=seoulKerbHeight}={}){
  const rings=[];
  for(const surface of surfaces)if(roads.has(surface.kind))for(const ring of surface.rings)rings.push(ring.map(scene));
  const sort=(x,z)=>{
    const kind=ground(x+300,z+225);
    return roads.has(kind)?"road":walks.has(kind)?"walk":kind;
  };
  return boundaryKerbs(rings,sort,{height});
}

// 풀밭과 포장이 맞닿은 변을 따라가는 경계석 선(edging.js 에 넘긴다). 돌은 풀밭 쪽에 놓인다.
export function districtEdging(surfaces,ground,{green=["grass","grove"],paved=["path","stone","street"]}={}){
  const rings=[];
  for(const surface of surfaces)if(green.includes(surface.kind))for(const ring of surface.rings)rings.push(ring.map(scene));
  const sort=(x,z)=>{
    const kind=ground(x+300,z+225);
    return green.includes(kind)?"walk":paved.includes(kind)?"road":kind;
  };
  return boundaryLines(rings,sort,{least:2,clear:.5});
}

// 차도 한가운데에 놓인 실금 같은 포장 조각을 가려낸다. 측량 자료의 틈이 보도와 같은 포장으로 들어 있어,
// 그대로 그리면 아스팔트 위에 흰 판석 블록을 한 줄 박아 놓은 것처럼 보인다. 이런 조각은 둘레와 같은 아스팔트로 메운다.
// 폭이 한 뼘을 넘는 분리대와 교통섬은 손대지 않는다: 연석을 두른 보도로 남는다.
export function roadSlivers(surfaces,ground,{paved=["path","stone","street"],drive=["road","shared"]}={}){
  const found=new Set();
  for(const surface of surfaces){
    if(!paved.includes(surface.kind))continue;
    const ring=surface.rings[0];
    let twice=0,around=0,beside=0,count=0;
    for(let k=0;k<ring.length;k++){
      const a=ring[k],b=ring[(k+1)%ring.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
      twice+=a[0]*b[1]-b[0]*a[1];around+=length;
      if(length<.5)continue;
      const nx=-(b[1]-a[1])/length,ny=(b[0]-a[0])/length;
      for(const f of [.25,.5,.75]){
        const x=a[0]+(b[0]-a[0])*f,y=a[1]+(b[1]-a[1])*f;
        count++;
        if(drive.includes(ground(x+nx*.4,y+ny*.4))||drive.includes(ground(x-nx*.4,y-ny*.4)))beside++;
      }
    }
    // 넓이의 두 배를 둘레로 나누면 띠의 폭이 된다.
    const wide=Math.abs(twice)/Math.max(around,1e-6),share=beside/Math.max(count,1);
    // 실금이거나, 차도에 온통 둘러싸인 손바닥만 한 조각.
    if(wide<.35&&(share>.85||!count)||wide<1&&share>=.95&&Math.abs(twice)<=8)found.add(surface);
  }
  return found;
}
// roadSlivers 가 가려낸 조각을 차도로 바꿔 놓은 면 목록. 연석과 경계석이 그 둘레에 서지 않게 한다.
export const withoutSlivers=(surfaces,slivers)=>surfaces.map(surface=>slivers.has(surface)?{...surface,kind:"road"}:surface);

// 띠 모양 길(북촌): 보도 윤곽을 따라가며 차도와 맞닿은 변에만 연석을 세운다.
// paths: {kind, outline:[{x,y}], left, right}. 횡단보도와 골목 어귀는 연석을 낮춘 채 비워 둔다.
// verges 에 이름을 올린 차도는 보도 없이 풀밭과 맞닿은 가장자리에도 연석을 세운다.
export function ribbonKerbs(paths,{height=seoulKerbHeight,extraRoads=[],verges=[]}={}){
  const inside=(x,y,ring)=>{
    let hit=false;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const a=ring[i],b=ring[j];
      if((a.y>y)!==(b.y>y)&&x<a.x+(y-a.y)*(b.x-a.x)/(b.y-a.y))hit=!hit;
    }
    return hit;
  };
  const boxed=ring=>{
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
    for(const p of ring){minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);}
    return {ring,minX,maxX,minY,maxY};
  };
  const of=(kinds,keep=()=>true)=>paths.filter(path=>kinds.includes(path.kind)&&keep(path)).map(path=>boxed(path.outline));
  // 교통섬은 차도 한가운데의 보도다. 그 밖의 보도가 차도를 가로지르는 곳(갈림목을 건너가는 보도)은 턱 없이 이어진다.
  const island=path=>/교통섬/.test(path.name);
  const islands=of(["pavement"],island),walks=of(["pavement"],path=>!island(path));
  const gaps=of(["crosswalk","entrance","alley","lane","stairs"]),roads=[...of(["road"]),...extraRoads.map(boxed)];
  const hit=(list,x,y)=>list.some(b=>x>=b.minX&&x<=b.maxX&&y>=b.minY&&y<=b.maxY&&inside(x,y,b.ring));
  // 보도의 한가운데와 양옆이 모두 차도 위라면 그 보도는 차도를 건너가는 중이다.
  // (비스듬한 구간에서 보도가 차도 가장자리를 조금 덮는 것과 구별한다.)
  const across=[];
  for(const path of paths){
    if(path.kind!=="pavement"||island(path))continue;
    const reach=path.width/2+.4;
    for(let i=1;i<path.points.length;i++){
      const a=path.points[i-1],b=path.points[i],len=Math.hypot(b.x-a.x,b.y-a.y);
      if(len<1e-6)continue;
      const nx=-(b.y-a.y)/len*reach,ny=(b.x-a.x)/len*reach,count=Math.ceil(len);
      for(let k=0;k<=count;k++){
        const x=a.x+(b.x-a.x)*k/count,y=a.y+(b.y-a.y)*k/count;
        if(hit(roads,x,y)&&hit(roads,x+nx,y+ny)&&hit(roads,x-nx,y-ny))across.push({x,y,r:path.width/2+.8});
      }
    }
  }
  const crossing=(x,y)=>across.some(c=>Math.hypot(x-c.x,y-c.y)<c.r);
  const sort=(x,z)=>{
    const px=x+300,py=z+225;
    if(hit(islands,px,py))return "walk";
    return hit(walks,px,py)?crossing(px,py)?"gap":"walk":hit(gaps,px,py)?"gap":hit(roads,px,py)?"road":null;
  };
  const local=ring=>ring.map(p=>({x:p.x-300,z:p.y-225}));
  const beside=boundaryKerbs([...islands,...walks].map(({ring})=>local(ring)),sort,{height});
  const edges=paths.filter(path=>path.kind==="road"&&verges.includes(path.name)).flatMap(path=>[local(path.left),local(path.right)]);
  const bare=(x,z)=>{
    const kind=sort(x,z);
    return kind==="road"?kind:kind==null?"walk":"taken";
  };
  return [...beside,...boundaryKerbs(edges,bare,{height,open:true})];
}
