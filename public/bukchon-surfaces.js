import {groundMaterial} from "./ground-texture.js";
// Layer ribbons in map space before draping them over the shared terrain grid.
const cross=(a,b,p)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
const area=points=>points.reduce((sum,p,i)=>{
  const q=points[(i+1)%points.length];return sum+p.x*q.y-p.y*q.x;
},0);
const bounds=points=>({minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x)),
  minY:Math.min(...points.map(p=>p.y)),maxY:Math.max(...points.map(p=>p.y))});
const overlaps=(a,b)=>a.maxX>b.minX&&a.minX<b.maxX&&a.maxY>b.minY&&a.minY<b.maxY;

function clip(points,a,b,sign){
  const output=[];
  let previous=points.at(-1),distance=cross(a,b,previous)*sign;
  for(const point of points){
    const next=cross(a,b,point)*sign;
    if((distance<0)!==(next<0)){
      const t=distance/(distance-next);
      output.push({x:previous.x+(point.x-previous.x)*t,y:previous.y+(point.y-previous.y)*t});
    }
    if(next>=0)output.push(point);
    previous=point;distance=next;
  }
  return output;
}

export function coverTriangles(triangles){
  return triangles.flatMap(points=>{
    const twiceArea=area(points);
    return Math.abs(twiceArea)>1e-5?[{points,box:bounds(points),sign:Math.sign(twiceArea)}]:[];
  });
}

export function coverRibbon(path){
  return coverTriangles(path.left.slice(1).flatMap((left,i)=>{
    const a=path.left[i],b=path.right[i],c=path.right[i+1];
    return [[a,b,c],[a,c,left]];
  }));
}

export function exposedSurface(points,covered){
  const box=bounds(points);
  let exposed=[points];
  for(const {points:triangle,box:extent,sign} of covered){
    if(!overlaps(box,extent))continue;
    const remaining=[];
    for(let interior of exposed){
      if(!overlaps(bounds(interior),extent)){remaining.push(interior);continue;}
      for(const [i,a] of triangle.entries()){
        const b=triangle[(i+1)%3],outside=clip(interior,a,b,-sign);
        if(outside.length>=3&&Math.abs(area(outside))>1e-5)remaining.push(outside);
        interior=clip(interior,a,b,sign);
        if(interior.length<3)break;
      }
    }
    exposed=remaining;
    if(!exposed.length)break;
  }
  return exposed;
}

export function crosswalkPaintBands(left,right){
  const bands=[],stripe=.56,period=1.24,inset=.22;
  const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
  let distance=0,start=.28;
  for(let i=1;i<left.length;i++){
    const before=mix(left[i-1],right[i-1],.5),after=mix(left[i],right[i],.5);
    const length=Math.hypot(after.x-before.x,after.y-before.y);
    if(length<.001)continue;
    const edgeAt=t=>{
      const a=mix(left[i-1],left[i],t),b=mix(right[i-1],right[i],t);
      const inner=Math.min(.25,inset/Math.hypot(b.x-a.x,b.y-a.y));
      return [mix(a,b,inner),mix(b,a,inner)];
    };
    const end=distance+length;
    while(start<end){
      const low=Math.max(0,(start-distance)/length),high=Math.min(1,(start+stripe-distance)/length);
      if(high>low){
        const [a,b]=edgeAt(low),[c,d]=edgeAt(high);
        bands.push([a,b,d,c]);
      }
      // Keep the same stripe phase when a white band spans a bend in the crossing.
      if(start+stripe>end)break;
      start+=period;
    }
    distance=end;
  }
  return bands;
}

// 북촌·광화문 일대 인도의 화강석 판석. 모든 도시가 함께 쓰는 판석 질감을 입는다(ground-texture.js).
// alley: 골목의 조금 더 누른 돌. color: [r, g, b] 로 다른 색을 줄 때. side: 뒷면도 그릴 때. turn: 판석 줄이 놓일 방향(라디안).
export function bukchonPavers(T,{alley=false,color,side,turn=0}={}){
  return groundMaterial("slab",color??(alley?[162,150,137]:[176,177,166]),{roughness:.9,turn,...(side==null?{}:{side})});
}
