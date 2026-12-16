import {profile} from "./model-profiles.js";

// Small stationary components of each ride are baked once in local space.
// The rigid assembly stays indexed and moves with its original scene node.
export function parts(T){
  const positions=[],normals=[],colors=[],indices=[];
  const point=new T.Vector3(),normal=new T.Vector3(),c=new T.Color(),m=new T.Object3D(),nm=new T.Matrix3();
  function add(geometry,tint=0xffffff,x=0,y=0,z=0,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){
    m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.set(rx,ry,rz);m.updateMatrix();
    nm.getNormalMatrix(m.matrix);
    const {position:p,normal:n,color:v}=geometry.attributes,start=positions.length/3;
    c.setHex(tint);
    for(let i=0;i<p.count;i++){
      point.fromBufferAttribute(p,i).applyMatrix4(m.matrix);
      normal.fromBufferAttribute(n,i).applyNormalMatrix(nm);
      positions.push(point.x,point.y,point.z);normals.push(normal.x,normal.y,normal.z);
      if(v)colors.push(v.getX(i)*c.r,v.getY(i)*c.g,v.getZ(i)*c.b);
      else colors.push(c.r,c.g,c.b);
    }
    const ix=geometry.index;
    const mirrored=sx*sy*sz<0;
    for(let i=0;i<(ix?.count??p.count);i++){
      const j=mirrored?i+2-2*(i%3):i;
      indices.push(start+(ix?ix.getX(j):j));
    }
  }
  function tube(tint,r,knots,steps=8,sides=6){
    const path=new T.CatmullRomCurve3(knots.map(v=>new T.Vector3(...v)));
    const g=new T.TubeGeometry(path,steps,r,sides,false);
    add(g,tint);g.dispose();
  }
  function finish(){
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    g.setAttribute("normal",new T.Float32BufferAttribute(normals,3));
    g.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    g.setIndex(indices);g.computeBoundingBox();g.computeBoundingSphere();
    return g;
  }
  return {add,tube,finish};
}

// The hall and platform share one intact kiosk shell, even when the station
// loader converts the instances to district batches.
const machines=new WeakMap();
export function ticketMachine(T,parent,x=0,y=0,z=0,yaw=0){
  let data=machines.get(T);
  if(!data){
    const kit=parts(T);
    const shell=profile(T,[[0,.39,.282],[.078,.39,.282],[.1,.43,.31],[.54,.43,.31],
      [.747,.43,.348,0,.04],[.831,.43,.34,0,.037],[.884,.43,.31],
      [1.52,.43,.262,0,-.048],[1.69,.43,.29,0,-.02],[1.716,.443,.323],
      [1.853,.444,.336],[1.89,.408,.299]],{power:.23,sides:16,
      paint:j=>j<2?0x3b5267:j>=9?0x225486:0xe4ebe8});
    kit.add(shell);
    const slab=new T.BoxGeometry();
    const panel=(c,x,y,z,w,h,d)=>kit.add(slab,c,x,y,z,w,h,d,-.146);
    panel(0x253744,0,1.211,.271,.618,.463,.046);
    panel(0x68c1da,0,1.211,.297,.54,.392,.014);
    for(const side of [-1,1])for(let i=0;i<3;i++)
      panel(i===2?0xffcd59:0xdceeea,side*.122,1.30-i*.099,.296+.014*i,.206,.066,.012);
    kit.add(slab,0xbcc7c5,0,.77,.389,.63,.13,.058);
    kit.add(slab,0x1e3646,-.046,.777,.42,.422,.041,.014);
    kit.add(slab,0xffbe42,.238,.77,.424,.093,.073,.021);
    kit.add(slab,0x284155,0,.48,.311,.498,.14,.026);
    kit.add(slab,0xb7c5c5,0,.423,.355,.505,.025,.112);
    data={geometry:kit.finish(),material:new T.MeshStandardMaterial({vertexColors:true,roughness:.45})};
    data.geometry.userData.sharedProfile=true;
    machines.set(T,data);
  }
  const mesh=new T.Mesh(data.geometry,data.material);
  mesh.position.set(x,y,z);mesh.rotation.y=yaw;mesh.castShadow=true;parent.add(mesh);return mesh;
}

// Unit sections follow the original survey transforms, including pitched
// escalator handrails and the outer plaza's individual curved bays.
export function stationSections(T){
  return {
    post:profile(T,[[-.5,.69],[-.465,.69],[-.45,.405],[.402,.405],[.448,.46],[.5,.46]],
      {sides:8,key:"station-post"}),
    rail:profile(T,[[-.5,.5,.5],[.5,.5,.5]],{sides:8,axis:"z",key:"station-rail"}),
    cap:profile(T,[[-.5,.5,.5],[.5,.5,.5]],{sides:8,key:"station-cap"}),
    pier:profile(T,[[-.5,.483,.482],[-.47,.498,.493],[-.44,.416,.414],[.30,.413,.413],
      [.39,.429,.431],[.472,.582,.563],[.50,.59,.577]],{power:.48,sides:10,key:"station-pier"})
  };
}
