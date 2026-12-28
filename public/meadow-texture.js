import * as T from "three";

// 풀밭 결. 밝은 회색 바탕에 짧은 풀잎 획만 얹어, 재질 색(또는 꼭짓점 색)이 그대로 살아난다.
// 경주 풀밭과 같은 무늬를 다른 도시의 맨땅에도 쓴다.
let map;
export function meadowMap(){
 if(map)return map;
 const cv=document.createElement("canvas");cv.width=cv.height=128;
 const ctx=cv.getContext("2d"),img=ctx.createImageData(128,128);
 let seed=20241;
 const rng=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;
 for(let i=0;i<img.data.length;i+=4){
  const light=211+rng()*43;
  img.data[i]=img.data[i+1]=img.data[i+2]=light;img.data[i+3]=255;
 }
 ctx.putImageData(img,0,0);
 ctx.strokeStyle="rgba(121,123,113,.27)";
 for(let i=0;i<700;i++){
  const x=rng()*128,y=rng()*128;
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+1.6,y-2.2);ctx.stroke();
 }
 map=new T.CanvasTexture(cv);
 map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
 return map;
}
