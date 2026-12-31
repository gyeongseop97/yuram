import * as T from "three";

// Keep local distribution lines on one shoulder. Use only consecutive,
// raised kerb segments: intersections, beaches and ramps split the runs.
export function sideRuns(sections,choose){
  const runs=[];
  let last;
  for(const s of sections){
    if(s.side!==1||s.verge||s.road?.oneWay||Math.min(s.a.h,s.b.h)<.085||
        Math.min(s.a.width,s.b.width)<1.18||!choose(s))continue;
    const at=p=>({x:p.x+p.nx*.44,z:p.z+p.nz*.44});
    if(!last||Math.hypot(s.a.x-last.b.x,s.a.z-last.b.z)>.03||
      s.dx*last.dx+s.dz*last.dz<.965)runs.push([at(s.a)]);
    runs.at(-1).push(at(s.b));last=s;
  }
  return runs;
}

export function bukchonRuns(paths){
  return paths.filter(p=>p.kind==="lane").map(p=>p.right.map((q,i)=>({
    x:q.x*.83+p.points[i].x*.17-300,z:q.y*.83+p.points[i].y*.17-225})));
}

const up=new T.Vector3(0,1,0),colour=new T.Color();
let material,unit;
export function addStreetService(root,runs,elevation,clear,limit=20){
  const assets=[],anchors=[],pose=new T.Object3D(),v=new T.Vector3();
  function span(a,b,r,c){
    v.subVectors(b,a);
    pose.position.addVectors(a,b).multiplyScalar(.5);
    pose.scale.set(r,v.length(),r);pose.quaternion.setFromUnitVectors(up,v.normalize());pose.updateMatrix();
    assets.push([pose.matrix.clone(),c]);
  }
  const iron=0x404851;
  function support(point){
    const at=(x,y)=>new T.Vector3(point.x+point.nx*x,point.y+y,point.z+point.nz*x);
    span(at(0,-.08),at(0,7.18),.121,0xaaa59b);
    span(at(0,.55),at(0,1.31),.127,iron);
    for(const y of [.63,.88,1.13])span(at(0,y),at(0,y+.117),.13,0xe8ac44);
    span(at(-.59,6.95),at(.59,6.95),.048,iron);
    span(at(0,5.56),at(0,5.78),.149,iron);
    for(const x of [-.45,.45])span(at(x,6.96),at(x,7.17),.06,0x94aaad);
    anchors.push(point);
    return [at(-.45,7.14),at(.45,7.14),at(0,5.67)];
  }
  for(const path of runs){
    if(anchors.length+2>limit)break;
    let d=0,next=4,pending,prior;
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z,step=Math.hypot(dx,dz);
      if(step<.1)continue;
      while(next<=d+step&&anchors.length<limit){
        const t=(next-d)/step,x=a.x+t*dx,z=a.z+t*dz;
        next+=25.5;
        const p={x,z,y:elevation(x,z),nx:-dz/step,nz:dx/step};
        if(!Number.isFinite(p.y)||!clear(x,z)||anchors.some(q=>Math.hypot(q.x-x,q.z-z)<14)){
          pending=prior=null;continue;
        }
        if(!pending||Math.hypot(p.x-pending.x,p.z-pending.z)<25.12||
          Math.abs(p.y-pending.y)>4.2||!clear((x+pending.x)/2,(z+pending.z)/2)){
          pending=p;prior=null;continue;
        }
        if(!prior&&anchors.length+2>limit)break;
        prior??=support(pending);
        const target=support(p);
        for(let k=0;k<3;k++){
          let from=prior[k];
          for(let j=1;j<=4;j++){
            const f=j/4,to=prior[k].clone().lerp(target[k],f);
            to.y-=4*f*(1-f)*(k===2?.74:.44);
            span(from,to,k===2?.022:.014,0x333b45);from=to;
          }
        }
        prior=target;pending=p;
      }
      d+=step;
    }
  }
  if(!assets.length)return anchors;
  unit??=new T.CylinderGeometry(1,1,1,6);
  material??=new T.MeshLambertMaterial({color:0xffffff});
  const mesh=new T.InstancedMesh(unit,material,assets.length);
  for(const [i,[matrix,c]] of assets.entries()){
    mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,colour.setHex(c));
  }
  mesh.computeBoundingSphere();mesh.name="골목 전신주와 인입선";
  mesh.raycast=()=>{};mesh.receiveShadow=true;
  root.add(mesh);
  return anchors;
}
