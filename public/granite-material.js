import {groundMap} from "./ground-texture.js";

// 줄눈 없이 다듬은 화강석의 겉. 기단, 난간, 석축, 조각상이 함께 쓴다.
// 그림은 예전에 쓰던 돌 사진과 평균색이 같아서, 이 재질을 고쳐 쓰는 곳의 색 계산이 그대로 맞는다.
// (사진은 작고 뒤집어 이어 붙여서, 넓은 면에서는 좌우가 맞물린 얼룩 무늬가 보였다.)
let granite;
export function graniteMaterial(T){
 if(granite)return granite;
 granite=new T.MeshStandardMaterial({color:0xb4aea0,roughness:.98,side:T.DoubleSide});
 // 발소리를 고를 때 읽는 바닥 종류.
 granite.userData.feel="stone";
 if(typeof document!=="undefined"){
  granite.map=groundMap("granite",[.3164,.2739,.2247]);
  granite.color.setRGB(.80,.94,1.14);
 }
 return granite;
}
