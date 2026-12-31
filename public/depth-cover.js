// 가림막: 가까운 큰 덩이는 색을 칠하기 전에 깊이만 먼저 그려 둔다.
// 불투명한 것은 재질 순서대로 그려지므로, 도로 밑의 땅이나 담장 뒤 풍경처럼 결국 가려질 화소도 먼저 다 칠해진다.
// 깊이를 미리 깔아 두면 그런 화소는 계산 없이 걸러진다. 화면에 남는 그림은 달라지지 않는다.
//
// 가림막은 제 덩이의 자식이고, 기하와 재질을 그릴 때마다 제 덩이에서 읽는다. 그래서 덩이가 움직이거나 숨겨지거나
// 장면에서 빠지거나, 먼 거리용 기하로 바뀌거나, 재질이 비치는 것으로 바뀌어도 그 프레임부터 그대로 따라간다.
// 메모리도 더 들지 않는다. 깊이는 제 면보다 조금 뒤로 물려 두어 제 면은 언제나 통과한다.
//
// 서울은 world3d.js 의 묶음 단계에서 칸마다 한 장으로 만든다. 이 모듈은 저마다 장면을 짓는 지역 도시에서 쓴다.
// 정점을 옮기는 셰이더(바람에 흔들리는 잎처럼)는 깊이가 어긋나므로 받지 않는다. 그런 손질을 새로 만들면 steady 에서도 걸러야 한다.
// 물거울(water-mirror.js)이 물 재질을 잠깐 숨기는 동안에는 물의 가림막도 같이 빠진다(재질을 그릴 때마다 다시 살핀다).
export function makeDepthCovers(T,{reach=105,minRadius=1.5}={}){
  const shaders=new Map(),covers=new Map(),centre=new T.Vector3();
  // Reuse the companion if the same street comes back into range. A
  // weak key lets a streamed-out district release its source geometry.
  let standby=new WeakMap();
  const unseen=new T.MeshBasicMaterial({visible:false});
  let round=0;
  const shader=side=>{
    if(!shaders.has(side)){
      shaders.set(side,new T.MeshBasicMaterial({colorWrite:false,side,fog:false,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:2}));
    }
    return shaders.get(side);
  };
  function steady(mesh){
    if(!mesh.isMesh||mesh.isInstancedMesh||mesh.isSkinnedMesh||mesh.isBatchedMesh||mesh.userData.cover||
       mesh.morphTargetInfluences||mesh.renderOrder<=-5)return false;
    const material=mesh.material;
    // 제 셰이더를 쓰는 재질은 스스로 밝힌 것(userData.steadyDepth: 정점을 옮기지 않고 빈틈없이 칠한다)만 받는다. 고인 물이 그렇다.
    if(!material||Array.isArray(material)||!(material.isMeshStandardMaterial||material.isMeshLambertMaterial||
       material.isMeshBasicMaterial||material.isMeshPhongMaterial||material.userData.steadyDepth===true))return false;
    if(material.transparent||material.alphaTest>0||material.alphaHash||material.opacity!==1||!material.visible||
       !material.depthWrite||!material.depthTest||!material.colorWrite||material.depthFunc!==T.LessEqualDepth||
       material.polygonOffset||material.clippingPlanes||material.wireframe||material.displacementMap)return false;
    // 제 셰이더 손질이 있는 재질은 정점을 옮기지 않는다고 아는 것(바닥 질감, 표면 윤기)만 받는다.
    if(Object.hasOwn(material,"onBeforeCompile")&&!(material.userData.ground||material.userData.sheen))return false;
    const season=material.userData.seasonFoliage;
    return season!=="leaf"&&season!=="evergreen"&&Boolean(mesh.geometry?.attributes?.position);
  }
  function coverFor(mesh){
    const cover=new T.Mesh(mesh.geometry,shader(mesh.material.side));
    Object.defineProperty(cover,"geometry",{get:()=>mesh.geometry,set(){},configurable:true});
    Object.defineProperty(cover,"material",{get:()=>steady(mesh)?shader(mesh.material.side):unseen,set(){},configurable:true});
    // 다른 불투명한 것보다 먼저 그린다. 그림자를 드리우지 않고, 광선 검사에도 걸리지 않는다. 보이는 층은 제 덩이와 같이 쓴다.
    cover.renderOrder=-5;cover.matrixAutoUpdate=false;cover.layers=mesh.layers;
    cover.raycast=()=>{};cover.userData.cover=true;
    return cover;
  }
  // eye: 카메라의 세계 위치. root 아래에서 지금 보이는 덩이를 훑어 가까운 것에 가림막을 달고, 멀어졌거나 사라진 것은 뗀다.
  function sweep(root,eye){
    round++;
    root.traverseVisible(mesh=>{
      if(!steady(mesh))return;
      const geometry=mesh.geometry;
      if(!geometry.boundingSphere)geometry.computeBoundingSphere();
      const sphere=geometry.boundingSphere;
      const radius=sphere.radius*mesh.matrixWorld.getMaxScaleOnAxis();
      if(!(radius>=minRadius))return;
      centre.copy(sphere.center).applyMatrix4(mesh.matrixWorld);
      let cover=covers.get(mesh);
      const limit=radius+reach+(cover?14:0);
      if((centre.x-eye.x)**2+(centre.z-eye.z)**2>limit*limit)return;
      if(!cover){
        cover=standby.get(mesh)??coverFor(mesh);
        standby.delete(mesh);covers.set(mesh,cover);
      }
      cover.frustumCulled=mesh.frustumCulled;
      if(cover.parent!==mesh){mesh.add(cover);cover.updateMatrixWorld(true);}
      cover.userData.round=round;
    });
    for(const [mesh,cover] of covers){
      if(cover.userData.round!==round){cover.removeFromParent();covers.delete(mesh);standby.set(mesh,cover);}
    }
    return covers.size;
  }
  function clear(){
    for(const cover of covers.values())cover.removeFromParent();
    covers.clear();standby=new WeakMap();
  }
  return {sweep,clear};
}
