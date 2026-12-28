import {groundFeel} from "./ground-texture.js";

// 발밑 바닥이 무엇인지 알려 준다: "grass" "earth" "gravel" "sand" "stone" "asphalt" "wood", 모르면 null.
// 걸음 소리를 고를 때 쓴다.
// 바닥 재질에는 종류가 적혀 있다. 땅 결을 입힌 재질은 userData.ground, 그 밖의 바닥은 재질이나
// 그 그림(map)의 userData.feel. 그래서 발밑에 놓인 면을 찾아 그 재질만 읽으면 된다.
// 걸음마다 면을 다 훑지 않도록, 가까운 메시의 삼각형을 3 m 칸에 나눠 담아 둔다(한가할 때 조금씩).
const CELL=3,REACH=14,WIDE=420,RISE=.35,DROP=.42;

export function feelOf(material){
  const data=material?.userData;
  // 한 장에 여러 땅이 함께 그려진 재질(groundMask)은 면만 보고는 알 수 없다.
  if(!data||data.groundMask)return null;
  return data.feel??(data.ground?groundFeel(data.ground):null)??material.map?.userData?.feel??null;
}

export function underfoot(T,root){
  const indexed=new WeakMap(),queue=[];
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),matrix=new T.Matrix4(),sphere=new T.Sphere();
  const key=(x,z)=>x*65536+z;
  let near=[],seenX=Infinity,seenZ=Infinity,seenAt=-Infinity,waiting=0;

  function begin(mesh){
    const geometry=mesh.geometry,position=geometry.attributes.position;
    const per=Math.floor((geometry.index?geometry.index.count:position.count)/3);
    const materials=Array.isArray(mesh.material)?mesh.material:null;
    // 재질이 여럿이면 삼각형이 속한 묶음의 재질을 읽는다.
    const groups=materials?geometry.groups.map(group=>[group.start,group.start+group.count,feelOf(materials[group.materialIndex])]):null;
    const single=materials?null:feelOf(mesh.material);
    return {geometry,per,total:per*(mesh.isInstancedMesh?mesh.count:1),cells:new Map(),wide:[],next:0,done:false,
      feel:groups?id=>{const at=id%per*3;for(const [from,to,feel] of groups)if(at>=from&&at<to)return feel;return null;}:()=>single};
  }
  // 삼각형 하나의 세 꼭짓점을 월드 좌표로 a, b, c 에 담는다.
  function corners(mesh,entry,id){
    const position=entry.geometry.attributes.position,index=entry.geometry.index,at=id%entry.per*3;
    a.fromBufferAttribute(position,index?index.getX(at):at);
    b.fromBufferAttribute(position,index?index.getX(at+1):at+1);
    c.fromBufferAttribute(position,index?index.getX(at+2):at+2);
    if(mesh.isInstancedMesh){
      mesh.getMatrixAt(Math.floor(id/entry.per),matrix);matrix.premultiply(mesh.matrixWorld);
      a.applyMatrix4(matrix);b.applyMatrix4(matrix);c.applyMatrix4(matrix);
    }else{
      a.applyMatrix4(mesh.matrixWorld);b.applyMatrix4(mesh.matrixWorld);c.applyMatrix4(mesh.matrixWorld);
    }
  }
  function build(mesh,entry,until){
    while(entry.next<entry.total){
      const id=entry.next++;
      if(!entry.feel(id))continue;
      corners(mesh,entry,id);
      const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,ex=c.x-a.x,ey=c.y-a.y,ez=c.z-a.z;
      const up=dx*ez-ex*dz,side=dy*ez-dz*ey,front=dx*ey-dy*ex;
      // 디딜 수 있는 면만 담는다: 벽과 계단 챌면, 60도보다 가파른 면은 뺀다.
      if(Math.abs(up)<.0004||up*up<.25*(up*up+side*side+front*front))continue;
      const left=Math.floor(Math.min(a.x,b.x,c.x)/CELL),right=Math.floor(Math.max(a.x,b.x,c.x)/CELL);
      const fore=Math.floor(Math.min(a.z,b.z,c.z)/CELL),back=Math.floor(Math.max(a.z,b.z,c.z)/CELL);
      if((right-left+1)*(back-fore+1)>WIDE)entry.wide.push(id);
      else for(let x=left;x<=right;x++)for(let z=fore;z<=back;z++){
        const cell=key(x,z);
        let list=entry.cells.get(cell);
        if(!list)entry.cells.set(cell,list=[]);
        list.push(id);
      }
      if((entry.next&127)===0&&performance.now()>until)return false;
    }
    entry.done=true;
    return true;
  }
  function work(){
    if(waiting)return;
    const run=deadline=>{
      waiting=0;
      const until=performance.now()+Math.min(5,Math.max(1.5,deadline?.timeRemaining?.()??2.5));
      while(queue.length&&performance.now()<until){
        const mesh=queue[0],entry=indexed.get(mesh);
        if(!entry||entry.geometry!==mesh.geometry||build(mesh,entry,until))queue.shift();
      }
      if(queue.length)work();
    };
    waiting=globalThis.requestIdleCallback?requestIdleCallback(run,{timeout:300}):setTimeout(run,24);
  }
  function gather(x,z,now){
    near=[];
    root.traverseVisible(object=>{
      if(!object.isMesh||object.isSkinnedMesh)return;
      const material=object.material;
      if(Array.isArray(material)?!material.some(feelOf):!feelOf(material))return;
      const geometry=object.geometry;
      if(!geometry?.attributes.position)return;
      let bound;
      if(object.isInstancedMesh){
        if(!object.boundingSphere)object.computeBoundingSphere();
        bound=object.boundingSphere;
      }else{
        if(!geometry.boundingSphere)geometry.computeBoundingSphere();
        bound=geometry.boundingSphere;
      }
      if(!bound)return;
      sphere.copy(bound).applyMatrix4(object.matrixWorld);
      const reach=sphere.radius+REACH;
      if((sphere.center.x-x)**2+(sphere.center.z-z)**2>reach*reach)return;
      near.push(object);
      let entry=indexed.get(object);
      if(!entry||entry.geometry!==geometry)indexed.set(object,entry=begin(object));
      if(!entry.done&&!queue.includes(object))queue.push(object);
    });
    // 작은 메시(포장)부터 담는다. 큰 지형은 그 뒤에.
    queue.sort((p,q)=>(indexed.get(p)?.total??0)-(indexed.get(q)?.total??0));
    seenX=x;seenZ=z;seenAt=now;
    if(queue.length)work();
  }
  // x, z 는 월드 좌표, level 은 발이 놓인 높이. 그 높이 가까이에서 가장 위에 놓인 면의 종류를 낸다.
  return function feel(x,z,level,now=performance.now()){
    if((x-seenX)**2+(z-seenZ)**2>(REACH-5)**2||now-seenAt>2400)gather(x,z,now);
    const cell=key(Math.floor(x/CELL),Math.floor(z/CELL));
    let found=null,top=-Infinity;
    for(const mesh of near){
      const entry=indexed.get(mesh);
      if(!entry||entry.geometry!==mesh.geometry)continue;
      const list=entry.cells.get(cell);
      for(let pass=0;pass<2;pass++){
        const ids=pass?entry.wide:list;
        if(!ids)continue;
        for(const id of ids){
          corners(mesh,entry,id);
          const dx=b.x-a.x,dz=b.z-a.z,ex=c.x-a.x,ez=c.z-a.z,det=dx*ez-ex*dz;
          const u=((x-a.x)*ez-(z-a.z)*ex)/det;
          if(!(u>=-.0001&&u<=1.0001))continue;
          const w=(dx*(z-a.z)-dz*(x-a.x))/det;
          if(!(w>=-.0001&&u+w<=1.0001))continue;
          const y=a.y+u*(b.y-a.y)+w*(c.y-a.y);
          if(y>level+RISE||y<level-DROP||y<=top)continue;
          top=y;found=entry.feel(id);
        }
      }
    }
    return found;
  };
}
